/** 로그인·가입 실패를 사용자 문구(copy의 키)로. 원인을 모르면 부드러운 기본 문구. */
export function authMessageKey(error: { code?: string | undefined; status?: number | undefined; name?: string }) {
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "authExists";
    case "over_email_send_rate_limit":
      return "authMailLimit";
    case "over_request_rate_limit":
      return "authTooMany";
    case "email_address_not_authorized":
    case "signup_disabled":
    case "email_provider_disabled":
      return "authSignUpClosed";
    case "email_not_confirmed":
      return "authNotConfirmed";
    case "email_address_invalid":
      return "authBadEmail";
    case "weak_password":
      return "authWeakPassword";
  }
  // 서버에 닿지 못했거나(status 없음·0) 서버 오류
  if (error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500) return "loadFailed";
  return "authFailed";
}
