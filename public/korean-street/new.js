// Words for the games. Written for this site. Coins are earned by studying only.
const NEW = {
 "DUB": [
  {
   "id": "umbrella",
   "title": "One umbrella",
   "where": "Outside the café, rain",
   "level": "casual",
   "cast": {
    "W": "서연"
   },
   "turns": [
    [
     "W",
     "우산 하나밖에 없는데 어떡하지?",
     "There’s only one umbrella. What do we do?",
     "worried, looking up"
    ],
    [
     "you",
     "같이 쓰면 되지. 이리 와.",
     "We can share. Come here.",
     "calm, a little shy"
    ],
    [
     "W",
     "너 어깨 다 젖었잖아.",
     "Your shoulder is soaked.",
     "surprised"
    ],
    [
     "you",
     "괜찮아. 나 비 좋아해.",
     "It’s fine. I like the rain.",
     "lightly, hiding it"
    ],
    [
     "W",
     "거짓말. 어제는 싫다며.",
     "Liar. You said you hated it yesterday.",
     "laughing"
    ],
    [
     "you",
     "어제는 네가 없었으니까.",
     "That’s because you weren’t there yesterday.",
     "slow and quiet"
    ]
   ]
  },
  {
   "id": "secret",
   "title": "The scholarship",
   "where": "The dorm kitchen, night",
   "level": "casual",
   "cast": {
    "M": "민준"
   },
   "turns": [
    [
     "M",
     "너 요즘 왜 이렇게 늦게 들어와?",
     "Why do you come back so late these days?",
     "suspicious"
    ],
    [
     "you",
     "도서관에서 공부했어.",
     "I was studying at the library.",
     "tired"
    ],
    [
     "M",
     "매일? 나한테 숨기는 거 있지?",
     "Every day? You’re hiding something from me, right?",
     "leaning in"
    ],
    [
     "you",
     "사실은 장학금 신청했어.",
     "Actually, I applied for a scholarship.",
     "giving in"
    ],
    [
     "M",
     "야! 왜 이제 말해?",
     "Hey! Why are you only telling me now?",
     "loud, happy"
    ],
    [
     "you",
     "떨어질까 봐 말 못 했어.",
     "I couldn’t say it because I was afraid I’d fail.",
     "small voice"
    ]
   ]
  },
  {
   "id": "boss",
   "title": "The wrong file",
   "where": "An office, morning",
   "level": "formal",
   "cast": {
    "O": "부장님"
   },
   "turns": [
    [
     "O",
     "이 자료, 누가 보냈습니까?",
     "Who sent this file?",
     "cold"
    ],
    [
     "you",
     "제가 보냈습니다. 죄송합니다.",
     "I sent it. I’m sorry.",
     "straight, no excuse"
    ],
    [
     "O",
     "작년 숫자가 들어 있던데요.",
     "It had last year’s numbers in it.",
     "tapping the page"
    ],
    [
     "you",
     "바로 확인하고 다시 보내겠습니다.",
     "I’ll check it and send it again right away.",
     "quick and clear"
    ],
    [
     "O",
     "십 분 안에 됩니까?",
     "Can you do it in ten minutes?",
     "testing him"
    ],
    [
     "you",
     "네, 오 분이면 됩니다.",
     "Yes, five minutes is enough.",
     "sure of himself"
    ]
   ]
  },
  {
   "id": "grandma",
   "title": "The last bus",
   "where": "A bus stop, snow",
   "level": "polite",
   "cast": {
    "A": "할머니"
   },
   "turns": [
    [
     "A",
     "학생, 막차 벌써 갔어?",
     "Student, has the last bus already gone?",
     "out of breath"
    ],
    [
     "you",
     "네, 방금 떠났어요. 어디까지 가세요?",
     "Yes, it just left. How far are you going?",
     "kind"
    ],
    [
     "A",
     "시장 옆에. 걸어가면 돼.",
     "Next to the market. I can walk.",
     "waving it off"
    ],
    [
     "you",
     "눈이 와서 위험해요. 택시 불러 드릴게요.",
     "It’s snowing, it’s dangerous. I’ll call you a taxi.",
     "firm but warm"
    ],
    [
     "A",
     "아이고, 고마워서 어떡해.",
     "Oh my, how can I thank you.",
     "touched"
    ],
    [
     "you",
     "아니에요. 조심히 들어가세요.",
     "Not at all. Get home safely.",
     "small bow"
    ]
   ]
  }
 ],
 "BOSS": [
  [
   "지금 몇 시예요?",
   "What time is it now?",
   [
    "시"
   ],
   "세 시 반이에요."
  ],
  [
   "어디에서 왔어요?",
   "Where are you from?",
   [
    "에서",
    "왔",
    "사람"
   ],
   "우즈베키스탄에서 왔어요."
  ],
  [
   "한국어 얼마나 배웠어요?",
   "How long have you studied Korean?",
   [
    "년",
    "달",
    "개월",
    "학기"
   ],
   "일 년 정도 배웠어요."
  ],
  [
   "매운 음식 잘 먹어요?",
   "Do you eat spicy food well?",
   [
    "네",
    "아니",
    "잘",
    "못",
    "조금"
   ],
   "네, 잘 먹어요."
  ],
  [
   "주말에 보통 뭐 해요?",
   "What do you usually do on weekends?",
   [
    "해요",
    "가요",
    "봐요",
    "쉬",
    "운동",
    "공부",
    "만나"
   ],
   "친구 만나고 운동해요."
  ],
  [
   "전공이 뭐예요?",
   "What’s your major?",
   [
    "이에요",
    "예요",
    "전공",
    "비즈니스",
    "경영",
    "아이티",
    "컴퓨터"
   ],
   "아이티 경영이에요."
  ],
  [
   "내일 시간 있어요?",
   "Do you have time tomorrow?",
   [
    "네",
    "아니",
    "있",
    "없"
   ],
   "네, 오후에 있어요."
  ],
  [
   "여기 어떻게 왔어요?",
   "How did you get here?",
   [
    "버스",
    "지하철",
    "택시",
    "걸어",
    "타고"
   ],
   "버스 타고 왔어요."
  ],
  [
   "왜 한국에 가고 싶어요?",
   "Why do you want to go to Korea?",
   [
    "공부",
    "문화",
    "친구",
    "좋아",
    "때문",
    "싶"
   ],
   "한국 문화를 좋아해서 공부하고 싶어요."
  ],
  [
   "어제 뭐 먹었어요?",
   "What did you eat yesterday?",
   [
    "먹었"
   ],
   "어제 비빔밥 먹었어요."
  ],
  [
   "기숙사 방은 어때요?",
   "How is your dorm room?",
   [
    "좋",
    "작",
    "커",
    "깨끗",
    "따뜻",
    "추"
   ],
   "작지만 깨끗해요."
  ],
  [
   "몇 번 버스 타야 돼요?",
   "Which bus should I take?",
   [
    "번"
   ],
   "십삼 번 버스 타면 돼요."
  ]
 ],
 "NOISE": [
  [
   "subway",
   "W",
   "이번 역은 수원, 수원역입니다. 내리실 문은 왼쪽입니다.",
   "This stop is Suwon. The doors open on the left.",
   "Which side do you get off?",
   "Left",
   "Right",
   "Either side"
  ],
  [
   "market",
   "A",
   "세 개에 오천 원인데 네 개 줄게.",
   "It’s three for 5,000 won, but I’ll give you four.",
   "How many do you get?",
   "Four",
   "Three",
   "Five"
  ],
  [
   "phone",
   "M",
   "나 지금 2번 출구 앞이야. 어디야?",
   "I’m in front of exit 2. Where are you?",
   "Where is he?",
   "Exit 2",
   "Exit 1",
   "Exit 12"
  ],
  [
   "cafe",
   "W",
   "아이스 아메리카노 두 잔 나왔습니다.",
   "Two iced Americanos are ready.",
   "What is ready?",
   "Two iced Americanos",
   "One iced Americano",
   "Two hot Americanos"
  ],
  [
   "bus",
   "O",
   "학생, 카드 다시 찍어 주세요.",
   "Student, please tap your card again.",
   "What should you do?",
   "Tap the card again",
   "Pay cash",
   "Get off"
  ],
  [
   "street",
   "M",
   "이쪽으로 쭉 가다가 약국에서 오른쪽이에요.",
   "Go straight this way, then right at the pharmacy.",
   "Where do you turn?",
   "Right at the pharmacy",
   "Left at the pharmacy",
   "Right at the bank"
  ],
  [
   "phone",
   "W",
   "택배 기사인데요, 문 앞에 두고 갈까요?",
   "It’s the delivery driver. Shall I leave it at the door?",
   "What does the driver ask?",
   "To leave it at the door",
   "To meet downstairs",
   "To come tomorrow"
  ],
  [
   "canteen",
   "A",
   "오늘 김치찌개 다 떨어졌어요. 비빔밥 괜찮아요?",
   "We’re out of kimchi stew today. Is bibimbap okay?",
   "What is left?",
   "Bibimbap",
   "Kimchi stew",
   "Nothing"
  ]
 ],
 "ROOM": [
  [
   "lamp",
   "스탠드",
   "Lamp",
   60,
   "이건 스탠드예요."
  ],
  [
   "rug",
   "러그",
   "Rug",
   90,
   "이건 러그예요."
  ],
  [
   "plant",
   "화분",
   "Plant",
   70,
   "이건 화분이에요."
  ],
  [
   "poster",
   "포스터",
   "Poster",
   50,
   "이건 포스터예요."
  ],
  [
   "kettle",
   "주전자",
   "Kettle",
   80,
   "이건 주전자예요."
  ],
  [
   "lights",
   "전구",
   "String lights",
   120,
   "이건 전구예요."
  ],
  [
   "shelf",
   "책장",
   "Bookshelf",
   180,
   "이건 책장이에요."
  ],
  [
   "blanket",
   "담요",
   "Blanket",
   110,
   "이건 담요예요."
  ],
  [
   "table",
   "밥상",
   "Low table",
   160,
   "이건 밥상이에요."
  ],
  [
   "radio",
   "라디오",
   "Radio",
   220,
   "이건 라디오예요."
  ],
  [
   "heater",
   "난로",
   "Stove",
   260,
   "이건 난로예요."
  ],
  [
   "cat",
   "고양이 방석",
   "Cushion for the cat",
   300,
   "이건 고양이 방석이에요."
  ]
 ],
 "TIGER": {
  "start": "드디어 왔구나. 준비됐어? 시작하자!",
  "hit": "어? 제법인데!",
  "miss": "뭐라고? 안 들리는데!",
  "late": "시간 다 됐다!",
  "lose": "내가 졌다! 다음 주에 또 보자.",
  "win": "오늘은 내가 이겼네. 한 번 더 할래?"
 }
};
