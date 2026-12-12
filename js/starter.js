// Original, bundled practice material. Columns are separated by a vertical bar.
const lessons = [
  [
    '朝の支度',
    `wake up|目を覚ます|I woke up early today.|今日は早く目が覚めた。
get dressed|服を着る|Get dressed before breakfast.|朝ご飯の前に着替えてね。
head for ～|～へ向かう|We headed for the station.|私たちは駅へ向かった。
in a hurry|急いで|She left in a hurry.|彼女は急いで出発した。
leave ～ behind|～を置き忘れる|I left my keys behind.|鍵を置き忘れた。
run out of ～|～を使い切る|We ran out of milk.|牛乳を切らしてしまった。
time after time|何度も|He tried time after time.|彼は何度も試した。
be about to do|今にも…するところだ|I was about to call you.|ちょうど君に電話するところだった。
need not do|…する必要はない|You need not rush.|急ぐ必要はない。
have just done|…したばかりだ|The train has just arrived.|電車が着いたばかりだ。`,
  ],
  [
    '学校生活',
    `hand in ～|～を提出する|I handed in my report.|レポートを提出した。
catch up with ～|～に追いつく|I caught up with the class.|授業に追いついた。
go over ～|～を見直す|Let's go over our notes.|ノートを見直そう。
take part in ～|～に参加する|I took part in a contest.|コンテストに参加した。
look up ～|～を調べる|Look up the word online.|その単語をネットで調べて。
by heart|暗記して|I know that poem by heart.|その詩を暗記している。
be good at ～|～が得意だ|Aya is good at math.|アヤは数学が得意だ。
had better do|…したほうがよい|We had better check the date.|日付を確認したほうがいい。
used to do|かつてはよく…した|I used to draw in class.|以前は授業中によく絵を描いた。
be allowed to do|…することを許されている|We are allowed to use notes.|ノートの使用が認められている。`,
  ],
  [
    '人とのつながり',
    `get along with ～|～とうまくやっていく|I get along with my neighbors.|近所の人たちと仲良くしている。
look up to ～|～を尊敬する|I look up to my coach.|コーチを尊敬している。
count on ～|～を頼りにする|You can count on me.|私を頼っていいよ。
make fun of ～|～をからかう|Never make fun of others.|人をからかってはいけないよ。
hear from ～|～から便りがある|Did you hear from Ken?|ケンから連絡はあった？
by chance|偶然に|I met Yuki by chance.|偶然ユキに会った。
make up with ～|～と仲直りする|I made up with my sister.|姉と仲直りした。
would like to do|…したい|I'd like to meet your team.|君のチームに会ってみたい。
ask A to do|Aに…するよう頼む|I asked him to wait.|彼に待つよう頼んだ。
make A do|Aに…させる|The story made me laugh.|その話で思わず笑った。`,
  ],
  [
    '旅に出よう',
    `set off|出発する|We set off at six.|私たちは6時に出発した。
get on ～|～に乗る|We got on the bus.|バスに乗った。
get off ～|～から降りる|Get off the train here.|ここで電車を降りて。
on foot|徒歩で|We explored the town on foot.|歩いて町を見て回った。
check in|到着の手続きをする|We checked in at noon.|正午にチェックインした。
come across ～|～に偶然出会う|We came across a small lake.|偶然小さな湖を見つけた。
lose one's way|道に迷う|I lost my way in the city.|街で道に迷った。
as soon as …|…するとすぐに|Call as soon as you arrive.|着いたらすぐに電話して。
It takes A … to do|Aが～するのに…かかる|It takes me an hour to get there.|そこまで行くのに1時間かかる。
be worth doing|…する価値がある|This island is worth visiting.|この島は訪れる価値がある。`,
  ],
  [
    '計画と目標',
    `work on ～|～に取り組む|We are working on a new song.|新曲に取り組んでいる。
come up with ～|～を思いつく|I came up with a plan.|計画を思いついた。
carry out ～|～を実行する|We carried out the plan.|計画を実行した。
put off ～|～を延期する|We put off our trip.|旅行を延期した。
give up ～|～を諦める|She never gave up her dream.|彼女は夢を諦めなかった。
little by little|少しずつ|I improved little by little.|少しずつ上達した。
stick to ～|～を守り通す|Stick to your schedule.|予定を守り通そう。
in order to do|…するために|I ran in order to catch the bus.|バスに乗るために走った。
manage to do|なんとか…する|We managed to finish.|私たちはなんとか終えた。
fail to do|…し損なう|I failed to notice the sign.|標識を見落とした。`,
  ],
  [
    '気持ちを伝える',
    `look forward to ～|～を楽しみにする|I look forward to the trip.|旅行を楽しみにしている。
be proud of ～|～を誇りに思う|I'm proud of our team.|私たちのチームを誇りに思う。
be tired of ～|～に飽きている|I'm tired of this song.|この曲には飽きた。
be worried about ～|～を心配している|I'm worried about my cat.|うちの猫が心配だ。
cheer up|元気を出す|She cheered up after lunch.|彼女は昼食後に元気を取り戻した。
calm down|落ち着く|I took a breath to calm down.|落ち着くために深呼吸した。
in public|人前で|I enjoy speaking in public.|人前で話すのが好きだ。
cannot help doing|…せずにはいられない|I couldn't help smiling.|笑わずにはいられなかった。
wish S were …|Sが…ならいいのに|I wish you were here.|君がここにいたらいいのに。
seem to do|…するように思われる|They seem to know me.|彼らは私を知っているようだ。`,
  ],
  [
    '暮らしの中で',
    `turn on ～|～の電源を入れる|Turn on the light.|明かりをつけて。
turn off ～|～の電源を切る|I turned off the TV.|テレビを消した。
put away ～|～を片付ける|Put away your books.|本を片付けて。
throw away ～|～を捨てる|Don't throw away the box.|箱を捨てないで。
try on ～|～を試着する|Can I try on this jacket?|上着を試着してもいいですか。
for free|無料で|I got a ticket for free.|無料でチケットを手に入れた。
take care of ～|～の世話をする|I take care of a dog.|犬の世話をしている。
have A done|Aを…してもらう|I had my bike fixed.|自転車を直してもらった。
be made of ～|～でできている|This desk is made of wood.|この机は木でできている。
too … to do|あまりに…で～できない|It is too dark to read.|暗すぎて読めない。`,
  ],
  [
    '考えを整理する',
    `point out ～|～を指摘する|She pointed out a mistake.|彼女は間違いを指摘した。
find out ～|～を突き止める|We found out the cause.|原因を突き止めた。
figure out ～|～を理解する|I figured out the rules.|ルールが理解できた。
focus on ～|～に集中する|Focus on your breathing.|呼吸に集中して。
agree with ～|～に賛成する|I agree with your idea.|君の考えに賛成だ。
in fact|実際には|In fact, I was nervous.|実は緊張していた。
for example|例えば|Take this map, for example.|この地図を例にとってみよう。
not only A but also B|AだけでなくBも|I play not only golf but also tennis.|ゴルフもテニスもする。
whether A or B|AかBか|I wonder whether to stay or leave.|残るか帰るか迷っている。
the more …, the more ～|…すればするほどますます～|The more I read, the more I learn.|読むほどに学びが増える。`,
  ],
  [
    '自然と環境',
    `die out|絶滅する|Some species have died out.|いくつかの種は絶滅した。
bring about ～|～を引き起こす|Rain brought about a change.|雨が変化をもたらした。
deal with ～|～に対処する|How do we deal with waste?|ごみにどう対処しようか。
cut down on ～|～を減らす|We cut down on plastic.|プラスチックの使用を減らした。
make use of ～|～を利用する|We make use of sunlight.|日光を利用している。
as a result|その結果|As a result, the lake froze.|その結果、湖が凍った。
at risk|危険にさらされて|Their habitat is at risk.|生息地に危険が迫っている。
prevent A from doing|Aが…するのを防ぐ|Snow prevented us from leaving.|雪で出発できなかった。
be likely to do|…する可能性が高い|It is likely to rain.|雨が降りそうだ。
unless …|…しない限り|Seeds won't grow unless you water them.|水をやらないと種は育たない。`,
  ],
  [
    '挑戦と成長',
    `get over ～|～を乗り越える|I got over my fear.|恐怖を乗り越えた。
keep up with ～|～に遅れずについていく|I kept up with the group.|集団についていった。
make up one's mind|決心する|I made up my mind to enter.|参加する決心をした。
go through ～|～を経験する|We went through a tough time.|苦しい時期を経験した。
turn down ～|～を断る|I turned down the offer.|申し出を断った。
in the long run|長い目で見れば|It saves time in the long run.|長い目で見れば時間の節約になる。
at last|ついに|At last, we reached the top.|ついに頂上に着いた。
be willing to do|進んで…する|I'm willing to help.|喜んで手伝うよ。
cannot … enough|いくら…しても足りない|I can't thank you enough.|いくら感謝しても足りない。
keep doing|…し続ける|Keep moving forward.|前に進み続けよう。`,
  ],
];
const counts = { idiom: 0, grammar: 0 };
export const starter = {
  units: lessons.map(([title], i) => ({ unit: i + 1, title })),
  items: lessons.flatMap(([, rows], i) =>
    rows.split('\n').map((row, j) => {
      const [english, japanese, example_en, example_ja] = row.split('|');
      const type = j < 7 ? 'idiom' : 'grammar';
      const number = ++counts[type];
      return {
        id: 'start-' + type + number,
        unit: i + 1,
        type,
        number,
        english,
        japanese,
        example_en,
        example_ja,
      };
    }),
  ),
};
