package expo.modules.smsconsent

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// JS side: modules/sms-consent/index.ts. Uses Android's SMS User Consent API:
// when the next SMS with a code arrives (within 5 minutes of start), Android
// asks "Allow Needs2U to read this message?" and, on Allow, the full text is
// sent to JS as an "onSms" event. No SMS permission and no app hash in the
// message are needed, so the DLT templates stay as registered.
class SmsConsentModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context is not available")

  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("SmsConsent")

    Events("onSms")

    Function("start") { startListening() }

    Function("stop") { stopListening() }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val message = payload.data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
      if (payload.resultCode == Activity.RESULT_OK && message != null) {
        sendEvent("onSms", mapOf("message" to message))
      }
    }

    OnDestroy { stopListening() }
  }

  private fun startListening() {
    stopListening()
    SmsRetriever.getClient(context).startSmsUserConsent(null)

    val smsReceiver = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        @Suppress("DEPRECATION")
        val status = intent.extras?.get(SmsRetriever.EXTRA_STATUS) as? Status ?: return
        when (status.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            stopListening()
            @Suppress("DEPRECATION")
            val consent = intent.getParcelableExtra<Intent>(SmsRetriever.EXTRA_CONSENT_INTENT) ?: return
            // Only open Play services' own consent screen, never an intent
            // that would hand out URI permissions (intent redirection).
            val target = consent.resolveActivity(ctx.packageManager)
            val grantsUri = consent.flags and
              (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION) != 0
            if (target?.packageName != "com.google.android.gms" || grantsUri) return
            appContext.currentActivity?.startActivityForResult(consent, REQUEST_CODE)
          }
          // No SMS within 5 minutes: keep waiting while the screen is open.
          CommonStatusCodes.TIMEOUT -> startListening()
        }
      }
    }
    // Sent by Play services (guarded by its permission), so it must be
    // exported; Android 13+ requires saying so.
    val filter = IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(smsReceiver, filter, SmsRetriever.SEND_PERMISSION, null, Context.RECEIVER_EXPORTED)
    } else {
      context.registerReceiver(smsReceiver, filter, SmsRetriever.SEND_PERMISSION, null)
    }
    receiver = smsReceiver
  }

  private fun stopListening() {
    receiver?.let { runCatching { context.unregisterReceiver(it) } }
    receiver = null
  }

  companion object {
    private const val REQUEST_CODE = 4821
  }
}
