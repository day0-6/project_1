/** 방금 가입했는지. 가입하면 로그인 화면이 바로 홈으로 바뀌어서, 가입 안내는 홈에서 한 번 보여 준다. */
let pending = false;

export const welcome = {
  set(value: boolean) {
    pending = value;
  },
  get: () => pending,
};
