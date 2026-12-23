import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const subjects = JSON.parse(await readFile(path.join(root, 'src/data/subjects.json'), 'utf8'));
const banks = {};

for (const subject of subjects) {
  const filename = path.basename(subject.file);
  banks[subject.key] = JSON.parse(await readFile(path.join(root, 'public/data', filename), 'utf8'));
}

const payload = JSON.stringify({ subjects, banks }).replace(/</g, '\\u003c');
const html = String.raw`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#10131c">
<meta name="description" content="Автономная подготовка к зачётам и экзаменам. Работает без интернета.">
<title>Офлайн-тесты</title>
<style>
:root{color-scheme:dark;--bg:#10131c;--panel:#191e2a;--panel2:#202737;--line:#30394a;--text:#f4f6fb;--muted:#a9b2c4;--accent:#9a83ff;--green:#57d39b;--red:#ff7f88;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 70% -20%,#2c2850 0,transparent 45%),var(--bg);color:var(--text);min-height:100vh}button,select{font:inherit}button{cursor:pointer}.shell{width:min(920px,100% - 32px);margin:auto}.top{padding:26px 0 18px;display:flex;justify-content:space-between;align-items:center;gap:12px}.brand{font-weight:800;font-size:20px;letter-spacing:-.03em}.brand small{display:block;color:var(--muted);font-size:12px;font-weight:500;letter-spacing:0}.offline{font-size:12px;color:#bcebd7;background:#173328;border:1px solid #285641;padding:6px 10px;border-radius:20px}.hero{padding:16px 0 24px}.eyebrow{color:var(--accent);font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.hero h1{font-size:clamp(30px,6vw,48px);line-height:1.08;letter-spacing:-.045em;margin:10px 0}.hero p{color:var(--muted);margin:0;max-width:620px}.panel{background:linear-gradient(145deg,#1b2130,#171c27);border:1px solid var(--line);border-radius:20px;padding:clamp(18px,4vw,30px);box-shadow:0 20px 70px #0003}.select-row{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:end}.field label{display:block;font-size:13px;color:var(--muted);margin:0 0 7px}.field select{width:100%;height:48px;color:var(--text);background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:0 13px}.btn{border:0;border-radius:12px;padding:12px 17px;background:var(--accent);color:#171326;font-weight:750}.btn.secondary{background:var(--panel2);border:1px solid var(--line);color:var(--text)}.btn:disabled{opacity:.5;cursor:not-allowed}.meta{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:20px 0 12px;color:var(--muted);font-size:13px}.progress{height:6px;background:#303748;border-radius:8px;overflow:hidden}.progress i{display:block;width:0;height:100%;background:var(--accent);transition:width .2s}.question{font-size:clamp(19px,3vw,24px);font-weight:750;line-height:1.35;margin:24px 0 18px;white-space:pre-wrap}.answers{display:grid;gap:10px}.answer{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;color:var(--text);background:var(--panel2);border:1px solid var(--line);border-radius:13px;padding:13px 15px;transition:border-color .15s,background .15s}.answer:hover:not(:disabled){border-color:#7161be}.answer .letter{display:grid;place-items:center;flex:0 0 25px;height:25px;border-radius:8px;background:#30384a;color:#cbd2e0;font-size:12px;font-weight:800}.answer.correct{border-color:#30825f;background:#153629}.answer.correct .letter{background:#2c805b;color:white}.answer.wrong{border-color:#9c4c58;background:#3a2028}.answer.wrong .letter{background:#9c4c58;color:white}.answer.missed{border-color:#bd9850;background:#362f1e}.answer.missed .letter{background:#80672e;color:white}.feedback{margin-top:16px;padding:14px 16px;border:1px solid var(--line);border-left:3px solid var(--red);border-radius:12px;background:#171c27;display:grid;gap:4px;color:var(--muted);font-size:14px}.feedback.good{border-left-color:var(--green)}.feedback strong{color:var(--text);font-size:15px}.actions{display:flex;justify-content:space-between;gap:10px;margin-top:22px}.empty{text-align:center;padding:35px 10px;color:var(--muted)}.hidden{display:none!important}.summary{margin-top:20px;padding:15px;border-radius:12px;background:var(--panel2);color:var(--muted)}.footer{padding:18px 0 32px;color:#778196;font-size:12px;text-align:center}.start{margin-top:18px}.counter{font-variant-numeric:tabular-nums}@media(max-width:600px){.top{padding-top:18px}.select-row{grid-template-columns:1fr}.select-row>.btn{width:100%}.panel{border-radius:16px}.actions .btn{flex:1;padding:11px 9px}}
</style>
</head>
<body>
<main class="shell">
<header class="top"><div class="brand">Подготовка к экзаменам<small>Один файл · все вопросы внутри</small></div><span class="offline">● Работает офлайн</span></header>
<section class="hero"><div class="eyebrow">Тренировка без интернета</div><h1>Проверь знания<br>и сразу разбери ответ</h1><p>Выбери предмет и отвечай на вопросы. После каждого выбора покажем твой вариант и правильный ответ. Прогресс хранится только до закрытия страницы.</p></section>
<section class="panel">
<div id="setup"><div class="select-row"><div class="field"><label for="subject">Предмет</label><select id="subject"></select></div><button class="btn" id="start">Начать тест</button></div><button class="btn secondary start" id="shuffle">Начать в случайном порядке</button><div class="summary" id="subjectInfo"></div></div>
<div id="quiz" class="hidden"><div class="meta"><span id="subjectTitle"></span><span class="counter" id="counter"></span><span id="score"></span></div><div class="progress"><i id="progress"></i></div><div class="question" id="question"></div><div class="answers" id="answers"></div><div id="feedback"></div><div class="actions"><button class="btn secondary" id="back">← Предметы</button><button class="btn" id="next" disabled>Следующий вопрос →</button></div></div>
<div id="done" class="hidden"><div class="empty"><div style="font-size:42px">✓</div><h2 id="doneTitle">Тест завершён</h2><p id="doneText"></p><button class="btn" id="again">Ещё раз</button> <button class="btn secondary" id="doneBack">Выбрать предмет</button></div></div>
</section>
<footer class="footer">Автономная версия. Не требует установки и подключения к сети.</footer>
</main>
<script>
'use strict';
const DATA=__EMBEDDED_DATA__;
const $=id=>document.getElementById(id);
let pool=[],index=0,score=0,chosen=[],locked=false,activeSubject=null;
const select=$('subject');
for(const subject of DATA.subjects){const option=document.createElement('option');option.value=subject.key;option.textContent=subject.title;select.append(option)}
function getSubject(){return DATA.subjects.find(item=>item.key===select.value)||DATA.subjects[0]}
function showSetup(){ $('quiz').classList.add('hidden');$('done').classList.add('hidden');$('setup').classList.remove('hidden') }
function startTest(randomize){activeSubject=getSubject();pool=(DATA.banks[activeSubject.key]||[]).map(item=>({...item,choices:[...item.choices]}));if(randomize)pool.sort(()=>Math.random()-.5);index=0;score=0;$('setup').classList.add('hidden');$('done').classList.add('hidden');$('quiz').classList.remove('hidden');render()}
function render(){const item=pool[index];if(!item){finish();return}locked=false;chosen=[];$('subjectTitle').textContent=activeSubject.title;$('counter').textContent='Вопрос '+(index+1)+' из '+pool.length;$('score').textContent='Верно: '+score;$('progress').style.width=((index)/pool.length*100)+'%';$('question').textContent=item.question;$('feedback').replaceChildren();$('answers').replaceChildren();$('next').disabled=true;$('next').textContent=index===pool.length-1?'Завершить тест':'Следующий вопрос →';const multi=item.correctAnswers.length>1;item.choices.forEach((choice,n)=>{const button=document.createElement('button');button.type='button';button.className='answer';const letter=document.createElement('span');letter.className='letter';letter.textContent=String.fromCharCode(65+n);const label=document.createElement('span');label.textContent=choice;button.append(letter,label);button.addEventListener('click',()=>choose(item,choice,button,multi));$('answers').append(button)})}
function choose(item,choice,button,multi){if(locked&&!multi)return;if(multi){if(chosen.includes(choice))chosen=chosen.filter(value=>value!==choice);else chosen.push(choice);button.classList.toggle('selected',chosen.includes(choice));if(chosen.length<item.correctAnswers.length)return;locked=true}else{chosen=[choice];locked=true}const correct=item.correctAnswers.every(value=>chosen.includes(value))&&chosen.every(value=>item.correctAnswers.includes(value));if(correct)score++;[...$('answers').children].forEach((node,n)=>{node.disabled=true;const value=item.choices[n];if(item.correctAnswers.includes(value))node.classList.add(chosen.includes(value)?'correct':'missed');else if(chosen.includes(value))node.classList.add('wrong')});const feedback=document.createElement('div');feedback.className='feedback '+(correct?'good':'');const headline=document.createElement('strong');headline.textContent=correct?'Правильно!':'Неправильно';const yours=document.createElement('span');yours.textContent='Твой ответ: '+(chosen.length?chosen.join('; '):'не выбран');const right=document.createElement('span');right.textContent='Правильный ответ: '+item.correctAnswers.join('; ');feedback.append(headline,yours,right);$('feedback').append(feedback);$('score').textContent='Верно: '+score;$('next').disabled=false}
function finish(){$('quiz').classList.add('hidden');$('done').classList.remove('hidden');$('progress').style.width='100%';$('doneTitle').textContent='Тест завершён';$('doneText').textContent='Результат: '+score+' из '+pool.length+' ('+Math.round(score/pool.length*100)+'%). Предмет: '+activeSubject.title}
select.addEventListener('change',()=>{const subject=getSubject();const count=(DATA.banks[subject.key]||[]).length;$('subjectInfo').textContent=count+' вопросов · '+(subject.group?'Группа '+subject.group:'')});
$('subjectInfo').textContent=(DATA.banks[getSubject().key]||[]).length+' вопросов · Группа '+(getSubject().group||'—');
$('start').addEventListener('click',()=>startTest(false));$('shuffle').addEventListener('click',()=>startTest(true));$('next').addEventListener('click',()=>{if($('next').disabled)return;index++;render()});$('back').addEventListener('click',showSetup);$('doneBack').addEventListener('click',showSetup);$('again').addEventListener('click',()=>startTest(false));
</script>
</body>
</html>`;

const output = html.replace('__EMBEDDED_DATA__', payload);
const destination = path.join(root, 'offline-quiz.html');
await writeFile(destination, output, 'utf8');
console.log('Created offline-quiz.html (' + (Buffer.byteLength(output) / 1024 / 1024).toFixed(2) + ' MB, ' + subjects.length + ' subjects).');
