export interface NarrationCue {
  id: string;
  start: number;
  end: number;
  en: string;
  hi: string;
  prologue?: boolean;
}

/** Prologue and story cue windows map to the 105 s picture; narrator-first playback keeps picture motion at 1×. */
export const NARRATION_CUES: NarrationCue[] = [
  {
    id: "N01", start: 0, end: 7, prologue: true,
    hi: "Har saal hamare shehar mein ek Khoji bachchon ko dhoondhne aata hai. Woh chhoo le… toh subah hote hi bachcha gaayab.",
    en: "Every year, the Seeker comes looking for the children in our town. If it touches you… you disappear at sunrise.",
  },
  {
    id: "N02", start: 7, end: 15, prologue: true,
    hi: "Humne kabhi kisi bachche ko waapas aate nahi dekha.",
    en: "We’d never seen one of those children come back.",
  },
  {
    id: "N03", start: 0, end: 8,
    hi: "Is shehar mein kiraya paase phenkne se tay hota tha. Chaar khaane chalne par paanch sau dene padte. Jeb khaali nikli toh daav seedha tum par lagta.",
    en: "In this town, rent came down to a roll of the dice. Four tiles meant five hundred. If your pockets were empty, you became the stake.",
  },
  {
    id: "N04", start: 8, end: 15.3,
    hi: "Leo ne apni aankhon se dekha tha—paase ki ek galat chaal kisi ko chhota karke kaanch ke andar qaid kar sakti hai.",
    en: "Leo had seen what one bad roll could do. It could shrink someone down and trap them behind glass.",
  },
  {
    id: "N05", start: 15.3, end: 29.1,
    hi: "Maa ka ilaaj, udhaar, aur gullak mein bache thode se paise. Leo aur Bunty ke paas galti ki gunjaish bilkul nahi thi.",
    en: "There was Mom’s medicine, the debt, and whatever little money they had left. Leo and Bunty couldn’t afford a mistake.",
  },
  {
    id: "N06", start: 29.1, end: 39.1,
    hi: "Phir saamne aaye Vale Sahib. Shehar ka aadha hissa unka tha… aur Maa unhe pehle se jaanti thi.",
    en: "Then there was Mr. Vale. He owned half the square… and Mom already knew him.",
  },
  {
    id: "N07", start: 39.1, end: 52,
    hi: "Us raat Bunty ka paasa chhe par aakar ruka. Kiraya nau sau pachaas tha. Woh paise nahi de paaya, aur pal bhar mein kaanch ke andar qaid ho gaya.",
    en: "That night, Bunty rolled a six. The rent climbed to nine hundred and fifty. He couldn’t pay, and in seconds, he was trapped in glass.",
  },
  {
    id: "N08", start: 52, end: 74.2,
    hi: "Leo use chhudana chahta tha. Vale ne uske saamne aisa sauda rakha jisme kisi ek ko bachana tha.",
    en: "Leo wanted to get him out. Vale gave him a deal that meant choosing who to save.",
  },
  {
    id: "N09", start: 74.2, end: 84.9,
    hi: "Bunty ko dekhkar Leo ko yaad aaya ki usne uske liye kitna kuch kiya tha. Usne Vale par bharosa kiya.",
    en: "Looking at Bunty, Leo remembered everything his friend had done for him. He trusted Vale.",
  },
  {
    id: "N10", start: 84.9, end: 93.2,
    hi: "Haath milaya. Bunty azaad hua… par Maa Vale ke haath mein chhoti si reh gayi.",
    en: "They shook hands. Bunty was free… but Mom was suddenly small in Vale’s hand.",
  },
  {
    id: "N11", start: 93.2, end: 105,
    hi: "Leo uske peeche bhaaga. Khidki ke paar usne Papa ko dekha. Vale ne bas itna kaha—ab ghar poora hua. Leo ko laga tha woh apne dost ko bacha lega. Ab uska poora parivaar Vale ke chhote gharon mein qaid tha.",
    en: "Leo followed Vale. Through the window, he saw Dad. Vale only said, ‘Now the family’s complete.’ Leo thought he could save his friend. Now his whole family was trapped inside Vale’s little houses.",
  },
];
