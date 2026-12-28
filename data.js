// Exercise metadata follows free-exercise-db (public domain): https://github.com/yuhonas/free-exercise-db
// Chinese names were written for this app. p = primary muscles, s = secondary muscles.
window.MUSCLES = {
  chest: '胸部', deltoids: '肩部', triceps: '三頭肌', biceps: '二頭肌', forearm: '前臂', abs: '腹部', obliques: '側腹',
  upperBack: '背部', trapezius: '斜方肌', lowerBack: '下背', gluteal: '臀部', quadriceps: '股四頭肌', hamstring: '腿後側', adductors: '內收肌', calves: '小腿'
};
// id: [name, equipment, primary, secondary, default kg]
window.EXERCISES = {
  bench: ['槓鈴臥推', '槓鈴', ['chest'], ['deltoids', 'triceps'], 40],
  dbbench: ['啞鈴臥推', '啞鈴', ['chest'], ['deltoids', 'triceps'], 17.5],
  incdb: ['上斜啞鈴臥推', '啞鈴', ['chest'], ['deltoids', 'triceps'], 15],
  chestpress: ['機械胸推', '機械', ['chest'], ['deltoids', 'triceps'], 35],
  fly: ['蝴蝶機夾胸', '機械', ['chest'], [], 30],
  crossover: ['滑輪夾胸', '滑輪', ['chest'], ['deltoids'], 12.5],
  ohp: ['啞鈴肩推', '啞鈴', ['deltoids'], ['triceps'], 12.5],
  mshoulder: ['機械肩推', '機械', ['deltoids'], ['triceps'], 25],
  lateral: ['啞鈴側平舉', '啞鈴', ['deltoids'], [], 7.5],
  facepull: ['滑輪臉拉', '滑輪', ['deltoids'], ['upperBack'], 15],
  pushdown: ['滑輪三頭下壓', '滑輪', ['triceps'], [], 20],
  skull: ['仰臥三頭伸展', 'EZ 槓', ['triceps'], ['forearm'], 20],
  curl: ['啞鈴彎舉', '啞鈴', ['biceps'], ['forearm'], 10],
  bbcurl: ['槓鈴彎舉', '槓鈴', ['biceps'], ['forearm'], 20],
  hammer: ['錘式彎舉', '啞鈴', ['biceps'], [], 10],
  pullup: ['引體向上', '自重', ['upperBack'], ['biceps'], 0],
  pulldown: ['寬握滑輪下拉', '滑輪', ['upperBack'], ['biceps', 'deltoids'], 40],
  row: ['槓鈴划船', '槓鈴', ['upperBack'], ['biceps', 'deltoids'], 40],
  cablerow: ['坐姿滑輪划船', '滑輪', ['upperBack'], ['biceps', 'deltoids'], 40],
  squat: ['槓鈴深蹲', '槓鈴', ['quadriceps'], ['calves', 'gluteal', 'hamstring', 'lowerBack'], 50],
  goblet: ['高腳杯深蹲', '壺鈴', ['quadriceps'], ['calves', 'gluteal', 'hamstring', 'deltoids'], 16],
  legpress: ['腿推', '機械', ['quadriceps'], ['calves', 'gluteal', 'hamstring'], 80],
  legext: ['腿屈伸', '機械', ['quadriceps'], [], 30],
  legcurl: ['俯臥腿後勾', '機械', ['hamstring'], [], 25],
  rdl: ['羅馬尼亞硬舉', '槓鈴', ['hamstring'], ['calves', 'gluteal', 'lowerBack'], 50],
  deadlift: ['硬舉', '槓鈴', ['gluteal', 'hamstring', 'quadriceps'], ['calves', 'forearm', 'upperBack', 'lowerBack', 'trapezius'], 60],
  hipthrust: ['槓鈴臀推', '槓鈴', ['gluteal'], ['calves', 'hamstring'], 60],
  calf: ['站姿提踵', '機械', ['calves'], [], 40],
  legraise: ['懸垂舉腿', '自重', ['abs'], [], 0],
  plank: ['棒式', '自重', ['abs'], ['obliques', 'deltoids'], 0],
  tmrun: ['跑步機跑步', '有氧器材', ['quadriceps'], ['calves', 'hamstring'], 0],
  tmwalk: ['跑步機健走', '有氧器材', ['calves'], ['quadriceps', 'gluteal'], 0],
  bike: ['飛輪車', '有氧器材', ['quadriceps'], ['hamstring', 'calves'], 0],
  rower: ['划船機', '有氧器材', ['upperBack'], ['quadriceps', 'biceps'], 0]
};
// Sample templates: x = [exercise, kg, reps]
window.SAMPLE_TEMPLATES = [
  { name: '推日', blocks: [
    { sets: 4, rest: 120, x: [['bench', 60, 8]] },
    { sets: 3, rest: 90, x: [['incdb', 22.5, 10]] },
    { sets: 3, rest: 75, x: [['lateral', 10, 8], ['pushdown', 25, 8]] },
    { sets: 3, rest: 90, x: [['fly', 60, 10]], drop: { n: 2, pct: 20, all: false } }] },
  { name: '拉日', blocks: [
    { sets: 3, rest: 120, x: [['pullup', 0, 8]] },
    { sets: 4, rest: 120, x: [['row', 55, 8]] },
    { sets: 3, rest: 75, x: [['cablerow', 50, 10], ['facepull', 20, 12]] },
    { sets: 3, rest: 60, x: [['curl', 12.5, 10]], drop: { n: 1, pct: 20, all: false } }] },
  { name: '腿日', blocks: [
    { sets: 4, rest: 150, x: [['squat', 80, 6]] },
    { sets: 3, rest: 120, x: [['rdl', 70, 8]] },
    { sets: 3, rest: 90, x: [['legext', 40, 12], ['legcurl', 32.5, 12]] },
    { sets: 3, rest: 60, x: [['calf', 60, 15]] }] }
];
// Cardio is logged as time and distance. Other timed exercises are logged as time and weight.
window.CARDIO = ['tmrun', 'tmwalk', 'bike', 'rower'];
window.TIMED = ['plank'];
// Guides written for this app: [English name, difficulty 1-3, steps, cues]
window.GUIDE = {
  bench: ['Barbell Bench Press', 2, ['躺在臥推椅上，雙腳踩穩，肩胛骨往後夾緊。', '握距略寬於肩，把槓推離架子，停在胸部正上方。', '吸氣，把槓慢慢放到胸部中段。', '吐氣，把槓推回起始位置。'], ['手腕保持直立', '手肘和身體約 45 到 70 度', '臀部不離開椅面']],
  dbbench: ['Dumbbell Bench Press', 1, ['躺在平椅上，啞鈴舉在胸部上方。', '吸氣，手肘往下放到約與椅面同高。', '吐氣，往上推並讓啞鈴稍微靠近。'], ['肩胛骨夾緊', '兩手同速', '底部不要放鬆']],
  incdb: ['Incline Dumbbell Press', 1, ['把椅背調到 30 度左右，啞鈴放在肩膀上方。', '吸氣，往下放到上胸兩側。', '吐氣，往上推到手臂接近伸直。'], ['椅背不要太直', '下背自然貼近椅背', '不聳肩']],
  chestpress: ['Machine Chest Press', 1, ['調整座椅，讓把手和胸部中段同高。', '背部貼緊椅背，吐氣把手往前推。', '吸氣，慢慢回到起始位置。'], ['手肘不要鎖死', '肩膀下沉', '重量片不要撞擊']],
  fly: ['Machine Fly (Pec Deck)', 1, ['調整座椅，讓把手和胸部同高。', '手肘微彎，吐氣把雙手往胸前靠攏。', '在中間夾緊胸部，停一下。', '吸氣，慢慢打開到胸部有伸展感。'], ['手肘角度固定', '背部貼緊椅背', '打開時放慢速度']],
  crossover: ['Cable Crossover', 1, ['滑輪調到肩膀上方，雙手各握一個把手。', '往前站一步，上身微微前傾。', '吐氣，雙手往下往前靠攏。', '吸氣，慢慢回到手臂打開。'], ['手肘微彎', '用胸部帶動手臂', '身體不要晃動']],
  ohp: ['Dumbbell Shoulder Press', 1, ['坐直，啞鈴舉到耳朵兩側。', '吐氣，往上推到手臂接近伸直。', '吸氣，慢慢放回耳朵高度。'], ['腹部收緊', '下背不要過度拱起', '手腕在手肘正上方']],
  mshoulder: ['Machine Shoulder Press', 1, ['調整座椅，讓把手和肩膀同高。', '背部貼緊椅背，吐氣往上推。', '吸氣，慢慢放回起始位置。'], ['不聳肩', '手肘不要鎖死', '頭部保持中立']],
  lateral: ['Dumbbell Lateral Raise', 1, ['站直，啞鈴放在身體兩側。', '手肘微彎，吐氣往兩側抬到肩膀高度。', '吸氣，慢慢放下。'], ['用手肘帶動', '不要甩動身體', '重量選輕一點']],
  facepull: ['Cable Face Pull', 1, ['滑輪調到臉部高度，雙手握住繩索。', '往後站一步，吐氣把繩索拉向臉部兩側。', '停一下，吸氣慢慢放回。'], ['手肘抬高', '肩胛骨往後夾', '身體不要後仰']],
  pushdown: ['Cable Triceps Pushdown', 1, ['站在滑輪前，手肘夾在身體兩側。', '吐氣，把把手往下壓到手臂伸直。', '吸氣，慢慢回到前臂接近水平。'], ['上臂固定不動', '肩膀不要前傾', '底部停一下']],
  skull: ['Lying Triceps Extension', 2, ['躺在平椅上，把槓舉在肩膀上方。', '上臂固定，吸氣彎曲手肘，把槓放向額頭上方。', '吐氣，伸直手臂推回。'], ['手肘不要外開', '動作放慢', '重量從輕開始']],
  curl: ['Dumbbell Curl', 1, ['站直，啞鈴放在身體兩側，掌心朝前。', '吐氣，彎曲手肘把啞鈴舉到肩膀前。', '吸氣，慢慢放下到手臂伸直。'], ['手肘貼近身體', '不要甩動', '放下時放慢']],
  bbcurl: ['Barbell Curl', 1, ['站直，雙手與肩同寬反握槓鈴。', '吐氣，彎曲手肘把槓舉到胸前。', '吸氣，慢慢放下。'], ['上臂固定', '腹部收緊', '不要後仰']],
  hammer: ['Hammer Curl', 1, ['站直，啞鈴放在兩側，掌心相對。', '吐氣，維持掌心相對往上舉。', '吸氣，慢慢放下。'], ['手腕保持直立', '手肘不前移', '不要甩動']],
  pullup: ['Pull-up', 2, ['雙手略寬於肩握住單槓，身體懸空。', '肩膀先下沉，吐氣把胸部拉向單槓。', '吸氣，慢慢放下到手臂伸直。'], ['用背部發力', '身體不要擺盪', '下巴過槓']],
  pulldown: ['Wide-Grip Lat Pulldown', 1, ['大腿固定在護墊下，寬握橫槓。', '上身微微後傾，吐氣把橫槓拉到上胸。', '吸氣，慢慢放回手臂伸直。'], ['肩膀先下沉', '手肘往下拉', '不要用身體甩']],
  row: ['Barbell Bent-Over Row', 2, ['雙腳與臀同寬，屈髖讓上身前傾，背部打直。', '吐氣，把槓拉向肚臍上方。', '吸氣，慢慢放下到手臂伸直。'], ['背部保持平直', '手肘往後帶', '上身角度固定']],
  cablerow: ['Seated Cable Row', 1, ['坐直，膝蓋微彎，雙手握住把手。', '吐氣，把把手拉向腹部，夾緊肩胛骨。', '吸氣，慢慢放回並伸展背部。'], ['胸口挺起', '不聳肩', '上身不要大幅晃動']],
  squat: ['Barbell Squat', 2, ['槓放在上背，雙腳與肩同寬，腳尖微微外開。', '吸氣收緊腹部，臀部往後往下坐。', '蹲到大腿約與地面平行。', '吐氣，腳掌踩穩站起來。'], ['膝蓋朝腳尖方向', '背部打直', '重心在腳掌中間']],
  goblet: ['Goblet Squat', 1, ['雙手把壺鈴抱在胸前，雙腳與肩同寬。', '吸氣往下蹲，手肘落在膝蓋內側。', '吐氣站起來。'], ['胸口挺起', '腳跟不離地', '壺鈴貼近身體']],
  legpress: ['Leg Press', 1, ['坐進機器，雙腳與肩同寬踩在踏板上。', '吸氣，彎曲膝蓋讓踏板靠近。', '吐氣，用腳掌把踏板推開。'], ['膝蓋不要鎖死', '下背貼緊椅墊', '膝蓋不要內夾']],
  legext: ['Leg Extension', 1, ['調整座椅，讓膝蓋對齊機器轉軸。', '吐氣，伸直膝蓋把護墊往上抬。', '頂端停一下，吸氣慢慢放下。'], ['大腿貼緊椅面', '不要用力甩', '放下時放慢']],
  legcurl: ['Lying Leg Curl', 1, ['趴在機器上，護墊放在腳踝後方。', '吐氣，彎曲膝蓋把護墊拉向臀部。', '吸氣，慢慢放回。'], ['臀部貼緊椅面', '動作平穩', '頂端停一下']],
  rdl: ['Romanian Deadlift', 2, ['站直握槓，膝蓋微彎。', '吸氣，臀部往後推，讓槓沿著大腿往下。', '感到腿後側伸展後，吐氣把臀部往前推回站姿。'], ['背部保持平直', '槓貼近身體', '膝蓋角度固定']],
  deadlift: ['Barbell Deadlift', 3, ['站在槓前，槓在腳掌中間上方。', '屈髖握槓，背部打直，胸口挺起。', '吸氣收緊腹部，雙腳踩地把槓拉起。', '站直後，臀部往後推，把槓沿原路放回。'], ['槓貼近小腿', '背部不要拱起', '每下重新收緊腹部']],
  hipthrust: ['Barbell Hip Thrust', 2, ['上背靠在椅邊，槓放在髖部，雙腳踩穩。', '吐氣，臀部往上推到身體成一直線。', '頂端夾緊臀部，吸氣慢慢放下。'], ['下巴微收', '小腿在頂端約垂直地面', '不要拱腰']],
  calf: ['Standing Calf Raise', 1, ['前腳掌踩在踏板上，腳跟懸空。', '吐氣，踮起腳跟到最高點，停一下。', '吸氣，慢慢放下到小腿有伸展感。'], ['膝蓋保持穩定', '不要彈震', '活動範圍做完整']],
  legraise: ['Hanging Leg Raise', 2, ['雙手握住單槓，身體懸空。', '吐氣，捲起骨盆把雙腿抬高。', '吸氣，慢慢放下，不讓身體擺盪。'], ['用腹部發力', '可以先彎曲膝蓋', '放下時放慢']],
  plank: ['Plank', 1, ['前臂撐地，手肘在肩膀正下方。', '雙腳往後伸直，身體成一直線。', '收緊腹部和臀部，保持呼吸。'], ['臀部不要下沉', '脖子自然', '撐不住就停下']],
  tmrun: ['Treadmill Run', 1, ['先慢走幾分鐘熱身。', '逐步加快到能維持的速度。', '結束前放慢速度，走幾分鐘再停。'], ['夾好安全夾', '眼睛看前方', '腳步輕快']],
  tmwalk: ['Treadmill Walk', 1, ['從慢速開始。', '調到能說話、但會喘的速度或坡度。', '結束前慢慢降低速度。'], ['夾好安全夾', '不要一直扶把手', '上身保持直立']],
  bike: ['Stationary Bike', 1, ['調整座墊高度，踏板在最低點時膝蓋仍微彎。', '用輕阻力熱身幾分鐘。', '調整阻力，維持穩定的踏頻。'], ['膝蓋朝前', '肩膀放鬆', '不要左右晃動']],
  rower: ['Rowing Machine', 2, ['雙腳固定好，手臂伸直握住把手。', '先用腿往後推，再帶上身體，最後把把手拉向肋骨下方。', '反過來依序伸直手臂、前傾、彎曲膝蓋回到起點。'], ['腿先發力', '背部打直', '回程放慢']]
};
