// 이 파일만 수정하면 됩니다. (사진·자막·호칭·태명·성별)
// 사진은 images/ 폴더에 넣고 경로를 적어주세요. 파일이 없으면 임시 화면이 나옵니다.

window.CONFIG = {
  babyNickname: "튼튼이",       // 태명
  gender: "girl",               // "boy" 또는 "girl"  (정답은 소스에 보여도 OK)
  // 링크 뒤에 ?who=1 / ?who=2 / ?who=3 을 붙여 보내면 아기가 그 사람을 부릅니다.
  // 값이 없거나 잘못되면 defaultViewer(1)로 동작합니다. (예: index.html?who=2)
  defaultViewer: "1",
  viewers: {
    "1": "할머니, 할아버지",
    "2": "외할머니, 외할아버지",
    "3": "외삼촌",
  },
  music: "",                    // 배경음악 (사용 안 함)
  gapMs: 1000,                  // 장면 사이 여유

  scenes: [
    { type: "photo", image: "images/week06.jpg", label: "6주", caption: "6주, 콩알만 한 내가 처음 인사했어요", duration: 2000 },
    { type: "photo", image: "images/week07.jpg", label: "7주", caption: "7주, 작은 심장이 콩콩 뛰기 시작했어요", duration: 2000 },
    { type: "photo", image: "images/week08.jpg", label: "8주", caption: "8주, 손과 발이 쏙쏙 자라고 있어요", duration: 2000 },
    { type: "photo", image: "images/week09.jpg", label: "9주", caption: "9주, 하루하루 쑥쑥 커가는 중이에요", duration: 2000 },
    { type: "photo", image: "images/week10.jpg", label: "10주", caption: "10주, 이제 제법 아기 모습이죠?", duration: 2000 },
    { type: "photo", image: "images/week11.jpg", label: "11주", caption: "11주, 엄마 아빠 목소리가 들려요", duration: 2000 },
    { type: "photo", image: "images/week12.jpg", label: "12주", caption: "12주, 손가락 발가락이 또렷해졌어요", duration: 2000 },
    { type: "photo", image: "images/week13.jpg", label: "13주", caption: "13주, 쑥쑥 자라며 움직이고 있어요", duration: 2000 },
    { type: "photo", image: "images/week14.jpg", label: "14주", caption: "14주, 엄마 아빠를 만날 날이 가까워져요", duration: 2000 },
    {
      type: "baby",
      lines: [
        { text: "{call}!", duration: 2800 },
        { text: "쑥쑥 커서 얼른 만나러 갈게요!", duration: 3000 },
        { text: "이건 제 선물이에요", duration: 2200 },
      ],
    },
    { type: "cake", wish: "성별을 공개할게요", hint: "촛불을 눌러서 꺼주세요", afterBlowMs: 2700 },
    { type: "blackout", silenceMs: 2000 },
    { type: "reveal" },
  ],

  reveal: {
    boy:  { text: "저는 아들이랍니다",  c1: "#cfe3ff", c2: "#9cc4ff", ribbon: "#2f7ee6" },
    girl: { text: "저는 딸이랍니다", c1: "#ffe0ea", c2: "#ffb8cf", ribbon: "#ee3f6e" },
  },
};
