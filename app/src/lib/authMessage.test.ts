import assert from "node:assert/strict";
import { test } from "node:test";
import { authMessageKey } from "./authMessage.ts";

test("가입·로그인 실패는 원인에 맞는 문구로", () => {
  assert.equal(authMessageKey({ code: "user_already_exists", status: 422 }), "authExists");
  assert.equal(authMessageKey({ code: "over_email_send_rate_limit", status: 429 }), "authMailLimit");
  assert.equal(authMessageKey({ code: "email_address_not_authorized", status: 400 }), "authSignUpClosed");
  assert.equal(authMessageKey({ code: "email_not_confirmed", status: 400 }), "authNotConfirmed");
  assert.equal(authMessageKey({ code: "invalid_credentials", status: 400 }), "authFailed");
});

test("연결이 안 되면 이메일·비밀번호 탓을 하지 않는다", () => {
  assert.equal(authMessageKey({ name: "AuthRetryableFetchError", status: 0 }), "loadFailed");
  assert.equal(authMessageKey({ code: "unexpected_failure", status: 500 }), "loadFailed");
});
