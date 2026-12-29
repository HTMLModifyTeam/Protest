/**
 * 날짜 값으로 한국어 요일을 반환합니다.
 * @param {number} time - 날짜 값 (0 = 오늘 자정, 0.5 = 정오, 1 = 내일)
 * @returns {string} 한국어 요일
 */
export function getWeekday(time) {
  const date = new Date();
  date.setDate(date.getDate() + Math.floor(time));
  return ['일', '월', '화', '수', '목', '금', '토'][date.getDay()] + '요일';
}