package com.cosroad.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * 운행 중 위치 올리기 — 구글 Fused Location Provider · 포그라운드 서비스(type=location).
 *  · 15초마다(위치 화면 「보기 15초」와 같게) · 정확도 높음
 *  · 같은 자리(20m 안)면 덜 자주 — 60초에 한 번은 보낸다(웹 77-C 와 같은 셈)
 *  · 망이 끊기면 **마지막 점만** 다음에 보낸다(쌓아 두지 않는다 · 이력 0)
 *  · 끝: 웹 stopLive(여섯 갈래) → stopLive 다리 · 서버가 403/404/410 · 만료(최대 2시간) · 권한 회수
 */
class LiveLocationService : Service() {

    private lateinit var fused: FusedLocationProviderClient
    private val main = Handler(Looper.getMainLooper())
    private val net = Executors.newSingleThreadExecutor()
    private var lastSent: Location? = null
    private var lastSentAt = 0L
    @Volatile private var pending: Location? = null
    private var started = false

    private val callback = object : LocationCallback() {
        override fun onLocationResult(r: LocationResult) {
            val loc = r.lastLocation ?: return
            val now = System.currentTimeMillis()
            val prev = lastSent
            if (prev != null) {
                if (now - lastSentAt < PUSH_MS - 500) return
                if (prev.distanceTo(loc) < STILL_M && now - lastSentAt < FORCE_MS) return
            }
            pending = loc
            push()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        fused = LocationServices.getFusedLocationProviderClient(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val s = LiveState.session
        if (s == null) { stopSelf(); return START_NOT_STICKY }
        startAsForeground()
        if (!started) {
            started = true
            val req = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, PUSH_MS)
                .setMinUpdateIntervalMillis(PUSH_MS)
                .build()
            try {
                fused.requestLocationUpdates(req, callback, Looper.getMainLooper())
            } catch (e: SecurityException) {
                endBy("denied"); return START_NOT_STICKY
            }
            /* 끝 시각 — 서버가 준 만료와 2시간 가운데 이른 것 */
            val now = System.currentTimeMillis()
            val until = minOf(if (s.expiresAt > now) s.expiresAt else now + MAX_MS, now + MAX_MS)
            main.postDelayed({ endBy("stopped") }, until - now)
        }
        return START_NOT_STICKY        // 프로세스가 죽으면 되살리지 않는다(열쇠가 메모리에만 있다)
    }

    private fun startAsForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CH) == null) {
            nm.createNotificationChannel(NotificationChannel(CH, getString(R.string.live_channel), NotificationManager.IMPORTANCE_LOW))
        }
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val n: Notification = Notification.Builder(this, CH)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(getString(R.string.live_notice))
            .setOngoing(true)
            .setContentIntent(open)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTI_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        } else {
            startForeground(NOTI_ID, n)
        }
    }

    private fun push() {
        val loc = pending ?: return
        val s = LiveState.session ?: return
        net.execute {
            val body = JSONObject()
                .put("action", "push").put("org", s.org).put("carId", s.carId).put("key", s.key)
                .put("lat", loc.latitude).put("lon", loc.longitude).put("acc", loc.accuracy.toDouble())
                .toString()
            var code = 0
            try {
                val c = URL(s.apiUrl).openConnection() as HttpURLConnection
                c.requestMethod = "POST"
                c.connectTimeout = 10000; c.readTimeout = 10000
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                code = c.responseCode
                try { c.inputStream.close() } catch (_: Exception) {}
                c.disconnect()
            } catch (_: Exception) { code = 0 }
            main.post {
                if (LiveState.session !== s) return@post
                when (code) {
                    in 200..299 -> {
                        if (pending === loc) pending = null
                        lastSent = loc; lastSentAt = System.currentTimeMillis()
                    }
                    403, 404, 410 -> endBy("server")
                    else -> { /* 망 끊김 등 — 마지막 점만 남겨 다음 차례에 다시 보낸다(쌓지 않음) */ }
                }
            }
        }
    }

    /** 서비스가 **스스로** 끝낼 때 — 서버에 stop 을 보내고 웹에 알린다 */
    private fun endBy(why: String) {
        val s = LiveState.session
        LiveState.clear()
        if (s != null && why != "server") {
            net.execute {
                try {
                    val c = URL(s.apiUrl).openConnection() as HttpURLConnection
                    c.requestMethod = "POST"; c.doOutput = true
                    c.connectTimeout = 8000; c.readTimeout = 8000
                    c.setRequestProperty("Content-Type", "application/json")
                    val b = JSONObject().put("action", "stop").put("org", s.org).put("carId", s.carId).put("key", s.key).toString()
                    c.outputStream.use { it.write(b.toByteArray(Charsets.UTF_8)) }
                    c.responseCode; c.disconnect()
                } catch (_: Exception) {}
            }
        }
        LiveState.onEnded?.invoke(why)
        stopSelf()
    }

    /** 최근 앱 목록에서 밀어 닫으면 끈다 — 공개 창 「앱이 꺼져 있을 때는 모으지 않아요」 */
    override fun onTaskRemoved(rootIntent: Intent?) {
        if (LiveState.session != null) endBy("stopped")
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        try { fused.removeLocationUpdates(callback) } catch (_: Exception) {}
        main.removeCallbacksAndMessages(null)
        pending = null; lastSent = null
        net.shutdown()
        super.onDestroy()
    }

    companion object {
        const val CH = "live"
        const val NOTI_ID = 77
        const val PUSH_MS = 15_000L
        const val FORCE_MS = 60_000L
        const val STILL_M = 20f
        const val MAX_MS = 2 * 3600 * 1000L
    }
}
