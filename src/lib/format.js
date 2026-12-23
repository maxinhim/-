export function when(iso) {
  const at = new Date(iso);
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  if (min < 1440) return `${Math.floor(min / 60)}시간 전`;
  if (min < 10080) return `${Math.floor(min / 1440)}일 전`;
  const year = at.getFullYear() === new Date().getFullYear() ? '' : `${at.getFullYear()}년 `;
  return `${year}${at.getMonth() + 1}월 ${at.getDate()}일`;
}

const MESSAGES = {
  invalid_credentials: '이메일 또는 비밀번호가 맞지 않아요.',
  user_already_exists: '이미 가입한 이메일이에요. 로그인해주세요.',
  email_exists: '이미 가입한 이메일이에요. 로그인해주세요.',
  weak_password: '비밀번호를 더 길게 만들어주세요.',
  email_address_invalid: '이메일 주소를 확인해주세요.',
  validation_failed: '입력한 내용을 확인해주세요.',
  email_not_confirmed: '받은 메일에서 이메일 확인을 먼저 해주세요.',
  over_request_rate_limit: '잠시 후 다시 시도해주세요.',
  over_email_send_rate_limit: '잠시 후 다시 시도해주세요.',
  signup_disabled: '지금은 새로 가입할 수 없어요.',
};

export const errorText = (e) => MESSAGES[e?.code] ?? '연결이 원활하지 않아요. 잠시 후 다시 시도해주세요.';
