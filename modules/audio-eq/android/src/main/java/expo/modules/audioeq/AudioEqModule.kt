package expo.modules.audioeq

import android.media.AudioManager
import android.media.audiofx.Equalizer
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference
import kotlin.math.ln

private const val TAG = "AudioEq"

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
  private val effects = mutableMapOf<Int, Equalizer>()
  private val watched = mutableListOf<WeakReference<ExoPlayer>>()
  private var gains: DoubleArray = DoubleArray(UI_BANDS.size)
  @Volatile private var enabled = false

  // One listener is shared by every player we watch. Android calls it on the
  // player thread when the audio session is created or changes.
  private val playerListener = object : Player.Listener {
    override fun onAudioSessionIdChanged(audioSessionId: Int) {
      if (enabled) attachSession(audioSessionId)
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
    if (!enabled || sessionId == 0 || sessionId == C.AUDIO_SESSION_ID_UNSET) return
    if (effects.containsKey(sessionId)) {
      applyTo(effects[sessionId]!!)
      return
    }
    runCatching {
      val eq = Equalizer(0, sessionId)
      if (!eq.hasControl()) {
        eq.release()
        Log.w(TAG, "no control over session $sessionId")
        return
      }
      effects[sessionId] = eq
      applyTo(eq)
    }.onFailure { Log.w(TAG, "attach failed for session $sessionId", it) }
  }

  private fun watch(exo: ExoPlayer) {
    if (watched.any { it.get() === exo }) return
    watched.add(WeakReference(exo))
    runCatching { exo.addListener(playerListener) }
      .onFailure { Log.w(TAG, "listener failed", it) }
  }

  private fun releaseEffects() {
    effects.values.forEach { runCatching { it.release() } }
    effects.clear()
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
        if (enabled) {
          val sessionId = runCatching { exo.audioSessionId }.getOrDefault(C.AUDIO_SESSION_ID_UNSET)
          if (sessionId != C.AUDIO_SESSION_ID_UNSET) attachSession(sessionId)
        }
      }
    } catch (t: Throwable) {
      Log.w(TAG, "player scan failed", t)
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

  override fun definition() = ModuleDefinition {
    Name("AudioEq")

    OnDestroy {
      enabled = false
      releaseEffects()
      watched.clear()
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
          releaseEffects()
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

    /** Number of effects that are attached to a live audio session (for diagnostics). */
    Function("getActiveSessionCount") {
      effects.size
    }
  }
}
