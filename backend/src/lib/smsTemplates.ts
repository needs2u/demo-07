// The OTP SMS templates, word for word as registered on DLT (TRAI). The
// sent text must match the registered template exactly — only the {#var#}
// parts may change — so edit these only after registering the new wording.
// Each template's DLT template ID comes from its env variable and is sent
// with the message (lib/sms.ts, Sands Bulk SMS). Documented in
// docs/Needs2U_OTP_SMS_Templates.docx.

export type SmsTemplateKey =
  | 'CUSTOMER_LOGIN'
  | 'CUSTOMER_SIGNUP'
  | 'PARTNER_LOGIN'
  | 'PARTNER_SIGNUP'
  | 'CHANGE_PASSWORD';

export interface SmsTemplate {
  key: SmsTemplateKey;
  name: string;
  // Text with {#var#} placeholders, exactly as registered on DLT
  text: string;
  // What each {#var#} holds, in order
  variables: string[];
  // Env variable holding this template's DLT template ID
  templateIdEnv: string;
}

// How long an OTP stays valid — must match the expiry in twilioVerify.ts
// (and the "5 minutes" in the registered wording below).
export const OTP_VALID_MINUTES = 5;

export const SMS_TEMPLATES: Record<SmsTemplateKey, SmsTemplate> = {
  CUSTOMER_LOGIN: {
    key: 'CUSTOMER_LOGIN',
    name: 'Customer login',
    text: '{#var#} is your Needs2U login OTP. It is valid for 5 minutes. Do not share it with anyone. - Needs2U',
    variables: ['OTP code'],
    templateIdEnv: 'SMS_TEMPLATE_CUSTOMER_LOGIN',
  },
  CUSTOMER_SIGNUP: {
    key: 'CUSTOMER_SIGNUP',
    name: 'Customer sign-up',
    text: 'Welcome to Needs2U! Your verification code is {#var#}. Valid for 5 minutes. Do not share this code with anyone. - Needs2U',
    variables: ['OTP code'],
    templateIdEnv: 'SMS_TEMPLATE_CUSTOMER_SIGNUP',
  },
  PARTNER_LOGIN: {
    key: 'PARTNER_LOGIN',
    name: 'Partner login',
    text: '{#var#} is your Needs2U Partner login OTP. Valid for 5 minutes. Never share it, not even with Needs2U staff. - Needs2U',
    variables: ['OTP code'],
    templateIdEnv: 'SMS_TEMPLATE_PARTNER_LOGIN',
  },
  PARTNER_SIGNUP: {
    key: 'PARTNER_SIGNUP',
    name: 'Partner sign-up',
    text: 'Welcome to Needs2U Partner! Your verification code is {#var#}. Valid for 5 minutes. Do not share it with anyone. - Needs2U',
    variables: ['OTP code'],
    templateIdEnv: 'SMS_TEMPLATE_PARTNER_SIGNUP',
  },
  CHANGE_PASSWORD: {
    key: 'CHANGE_PASSWORD',
    name: 'Change password',
    text: '{#var#} is your OTP to change your Needs2U password. Valid for 5 minutes. If you did not request this, ignore this SMS. - Needs2U',
    variables: ['OTP code'],
    templateIdEnv: 'SMS_TEMPLATE_CHANGE_PASSWORD',
  },
};

// The template with its {#var#} placeholders filled in, in order.
export const renderSmsTemplate = (key: SmsTemplateKey, values: string[]): string => {
  let i = 0;
  return SMS_TEMPLATES[key].text.replace(/\{#var#\}/g, () => String(values[i++] ?? ''));
};
