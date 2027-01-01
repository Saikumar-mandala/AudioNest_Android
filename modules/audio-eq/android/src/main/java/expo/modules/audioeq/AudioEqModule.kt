package expo.modules.audioeq

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.MediaMetadataRetriever
import android.media.audiofx.Equalizer
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.roundToInt

private const val TAG = "AudioEq"

// Set from JS while a TV seek bar has focus. MainActivity reads this to turn
// D-pad left/right into seek events instead of moving focus away.
@Volatile
var seekFocused: Boolean = false

// The five bands the app UI shows, in Hz. They match the web equalizer.
private val UI_BANDS = doubleArrayOf(60.0, 230.0, 910.0, 3600.0, 14000.0)
private val UI_BANDS_LOG = DoubleArray(UI_BANDS.size) { ln(UI_BANDS[it]) }

/**
 * Real-time equalizer for the audio that expo-video plays.
 *
 * The Android framework does the audio processing. This module finds the
 * ExoPlayer instance that expo-video created, waits for its audio session,
 * and attaches `android.media.audiofx.Equalizer` to that session. Every gain
 * change is applied at once, so the sound changes while the track plays.
 */
@androidx.annotation.OptIn(UnstableApi::class)
class AudioEqModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  // Concurrent map: the player thread and the main thread can touch it.
  private val effects = ConcurrentHashMap<Int, Equalizer>()
  private val enhancers = ConcurrentHashMap<Int, LoudnessEnhancer>()
  private val watched = mutableListOf<WeakReference<ExoPlayer>>()
  private var gains: DoubleArray = DoubleArray(UI_BANDS.size)
  @Volatile private var enabled = false
  @Volatile private var normalize = false

  // One listener is shared by every player we watch. Android calls it on the
  // player thread when the audio session is created or changes.
  private val playerListener = object : Player.Listener {
    override fun onAudioSessionIdChanged(audioSessionId: Int) {
      // Android calls this on the player thread. Run all effect work on the main thread.
      main.post { if (enabled || normalize) attachSession(audioSessionId) }
    }
  }

  /** Gain in dB for a device band, interpolated between the five UI bands on a log scale. */
  private fun gainAt(freqHz: Double): Double {
    val g = gains
    val x = ln(freqHz.coerceAtLeast(20.0))
    if (x <= UI_BANDS_LOG.first()) return g.first()
    for (i in 0 until UI_BANDS_LOG.size - 1) {
      if (x <= UI_BANDS_LOG[i + 1]) {
        val t = (x - UI_BANDS_LOG[i]) / (UI_BANDS_LOG[i + 1] - UI_BANDS_LOG[i])
        return g[i] + (g[i + 1] - g[i]) * t
      }
    }
    return g.last()
  }

  private fun applyTo(eq: Equalizer) {
    runCatching {
      val range = eq.bandLevelRange
      val min = range[0].toInt()
      val max = range[1].toInt()
      for (b in 0 until eq.numberOfBands.toInt()) {
        // getCenterFreq returns millihertz.
        val freqHz = eq.getCenterFreq(b.toShort()) / 1000.0
        val mb = (gainAt(freqHz) * 100.0).toInt().coerceIn(min, max)
        eq.setBandLevel(b.toShort(), mb.toShort())
      }
      eq.enabled = enabled
    }.onFailure { Log.w(TAG, "apply failed", it) }
  }

  private fun applyAll() {
    effects.values.forEach { applyTo(it) }
  }

  private fun attachSession(sessionId: Int) {
    if (!enabled && !normalize) return
    if (sessionId == 0 || sessionId == C.AUDIO_SESSION_ID_UNSET) return
    if (enabled) {
      val existing = effects[sessionId]
      if (existing != null) {
        applyTo(existing)
      } else {
        runCatching {
          val eq = Equalizer(0, sessionId)
          if (!eq.hasControl()) {
            eq.release()
            Log.w(TAG, "no control over session $sessionId")
          } else {
            effects[sessionId] = eq
            applyTo(eq)
          }
        }.onFailure { Log.w(TAG, "attach failed for session $sessionId", it) }
      }
    }
    if (normalize) {
      val existingEnhancer = enhancers[sessionId]
      if (existingEnhancer != null) {
        applyEnhancer(existingEnhancer)
      } else {
        runCatching {
          val le = LoudnessEnhancer(sessionId)
          enhancers[sessionId] = le
          applyEnhancer(le)
        }.onFailure { Log.w(TAG, "normalize attach failed for session $sessionId", it) }
      }
    }
  }

  /** Volume normalization: boost quiet audio by a fixed gain when turned on. */
  private fun applyEnhancer(le: LoudnessEnhancer) {
    runCatching {
      le.setTargetGain(if (normalize) 400 else 0)
      le.enabled = normalize
    }.onFailure { Log.w(TAG, "normalize apply failed", it) }
  }

  private fun applyAllEnhancers() {
    enhancers.values.forEach { applyEnhancer(it) }
  }

  private fun watch(exo: ExoPlayer) {
    watched.removeAll { it.get() == null }
    if (watched.any { it.get() === exo }) return
    watched.add(WeakReference(exo))
    runCatching { exo.addListener(playerListener) }
      .onFailure { Log.w(TAG, "listener failed", it) }
  }

  private fun releaseEq() {
    effects.values.forEach { runCatching { it.release() } }
    effects.clear()
  }

  private fun releaseEffects() {
    releaseEq()
    enhancers.values.forEach { runCatching { it.release() } }
    enhancers.clear()
  }

  /**
   * Finds the live players in expo-video's VideoManager registry. Reflection is
   * used so this module does not depend on expo-video's Kotlin API. If the
   * lookup fails on a future expo-video version, the equalizer turns itself off
   * and the player keeps working.
   */
  private fun scan() {
    try {
      val vmClass = Class.forName("expo.modules.video.managers.VideoManager")
      val instance = vmClass.getField("INSTANCE").get(null)
      val field = vmClass.getDeclaredField("videoPlayersToVideoViews")
      field.isAccessible = true
      val map = field.get(instance) as? Map<*, *> ?: return
      for (key in map.keys.toList()) {
        if (key == null) continue
        val exo = runCatching {
          key.javaClass.getMethod("getPlayer").invoke(key) as? ExoPlayer
        }.getOrNull() ?: continue
        watch(exo)
        if (enabled || normalize) {
          val sessionId = runCatching { exo.audioSessionId }.getOrDefault(C.AUDIO_SESSION_ID_UNSET)
          if (sessionId != C.AUDIO_SESSION_ID_UNSET) attachSession(sessionId)
        }
      }
    } catch (t: Throwable) {
      Log.w(TAG, "player scan failed", t)
    }
    scanAudio()
  }

  /**
   * Finds the live players in expo-audio's AudioModule registry. The app plays
   * audio tracks with expo-audio, so the equalizer and loudness enhancer must
   * attach to those sessions too. Reflection is used so this module does not
   * depend on expo-audio's Kotlin API.
   */
  private fun scanAudio() {
    try {
      val audioModule = appContext.registry.getModule("ExpoAudio") ?: return
      val field = audioModule.javaClass.getDeclaredField("players")
      field.isAccessible = true
      val map = field.get(audioModule) as? Map<*, *> ?: return
      for (value in map.values.toList()) {
        if (value == null) continue
        val exo = runCatching {
          value.javaClass.getMethod("getPlayer").invoke(value) as? ExoPlayer
        }.getOrNull() ?: continue
        watch(exo)
        if (enabled || normalize) {
          val sessionId = runCatching { exo.audioSessionId }.getOrDefault(C.AUDIO_SESSION_ID_UNSET)
          if (sessionId != C.AUDIO_SESSION_ID_UNSET) attachSession(sessionId)
        }
      }
    } catch (t: Throwable) {
      Log.w(TAG, "audio player scan failed", t)
    }
  }

  private fun deviceInfo(): Map<String, Any> {
    return try {
      val am = appContext.reactContext?.getSystemService("audio") as? AudioManager
        ?: return mapOf("supported" to false)
      val eq = Equalizer(0, am.generateAudioSessionId())
      try {
        val range = eq.bandLevelRange
        mapOf(
          "supported" to true,
          "bands" to (0 until eq.numberOfBands.toInt()).map { eq.getCenterFreq(it.toShort()) / 1000 },
          "minDb" to range[0].toInt() / 100.0,
          "maxDb" to range[1].toInt() / 100.0
        )
      } finally {
        runCatching { eq.release() }
      }
    } catch (t: Throwable) {
      Log.w(TAG, "device info failed", t)
      mapOf("supported" to false)
    }
  }

  /**
   * Makes a poster image from a local audio or video file: the embedded cover
   * art for audio, or a video frame for video. Returns a local file path, or
   * an empty string when the file has no picture.
   */
  private fun createPoster(uri: String): String {
    val context = appContext.reactContext ?: return ""
    val retriever = MediaMetadataRetriever()
    var bitmap: Bitmap? = null
    return try {
      val parsed = Uri.parse(uri)
      when (parsed.scheme) {
        "content" -> retriever.setDataSource(context, parsed)
        "file" -> retriever.setDataSource(parsed.path)
        null -> retriever.setDataSource(uri)
        else -> retriever.setDataSource(uri)
      }
      val mime = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE) ?: ""
      if (mime.startsWith("video/")) {
        bitmap = retriever.getFrameAtTime(1_000_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: retriever.getFrameAtTime()
      }
      if (bitmap == null) {
        val art = retriever.embeddedPicture
        if (art != null && art.isNotEmpty()) {
          bitmap = BitmapFactory.decodeByteArray(art, 0, art.size)
        }
      }
      val source = bitmap ?: return ""
      val maxDim = 720
      val w = source.width
      val h = source.height
      if (w <= 0 || h <= 0) return ""
      val finalBitmap = if (max(w, h) > maxDim) {
        val scale = maxDim.toFloat() / max(w, h)
        Bitmap.createScaledBitmap(source, (w * scale).roundToInt(), (h * scale).roundToInt(), true)
      } else source
      val out = File(context.cacheDir, "poster_${System.currentTimeMillis()}.jpg")
      FileOutputStream(out).use { stream ->
        finalBitmap.compress(Bitmap.CompressFormat.JPEG, 85, stream)
      }
      out.absolutePath
    } catch (t: Throwable) {
      Log.w(TAG, "poster extract failed", t)
      ""
    } finally {
      runCatching { retriever.release() }
      runCatching { bitmap?.recycle() }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("AudioEq")

    /** Creates a poster image (cover art or video frame) from a local media file. */
    Function("createPoster") { uri: String ->
      createPoster(uri)
    }

    OnDestroy {
      enabled = false
      // Remove our listener from every player we watched, then release the effects.
      watched.forEach { ref ->
        ref.get()?.let { exo -> runCatching { exo.removeListener(playerListener) } }
      }
      watched.clear()
      releaseEffects()
    }

    /** What the device equalizer can do: band count, centre frequencies and dB range. */
    Function("getInfo") {
      deviceInfo()
    }

    /** Turns the equalizer on or off. Off releases the effect so the DSP stays free. */
    Function("setEnabled") { on: Boolean ->
      enabled = on
      main.post {
        if (on) {
          scan()
        } else {
          releaseEq()
        }
      }
    }

    /** Sets the five UI band gains in dB: [60, 230, 910, 3600, 14000] Hz. */
    Function("setBands") { db: List<Double> ->
      gains = DoubleArray(UI_BANDS.size) { i -> (db.getOrNull(i) ?: 0.0).coerceIn(-15.0, 15.0) }
      main.post {
        if (enabled) {
          scan()
          applyAll()
        }
      }
    }

    /** Looks for the player again, for example after a new track or a new player starts. */
    Function("rescan") {
      main.post {
        if (enabled) scan()
      }
    }

    /** Turns volume normalization on or off. Uses LoudnessEnhancer on the audio session. */
    Function("setNormalize") { on: Boolean ->
      normalize = on
      main.post {
        if (on) {
          scan()
          applyAllEnhancers()
        } else {
          enhancers.values.forEach { runCatching { it.enabled = false } }
        }
      }
    }

    /** Number of effects that are attached to a live audio session (for diagnostics). */
    Function("getActiveSessionCount") {
      effects.size
    }

    /** Lets a TV seek bar tell the native side that D-pad left/right should seek. */
    Function("setSeekFocused") { on: Boolean ->
      seekFocused = on
    }
  }
}
