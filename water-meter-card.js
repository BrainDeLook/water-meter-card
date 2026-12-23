// Water Meter Card 1.2.1 — no external dependencies.
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function normalizeConfig(config) {
  if (!config || !Array.isArray(config.meters) || !config.meters.length) throw new Error('Добавьте хотя бы один счётчик в meters.');
  return {type:'custom:water-meter-card', title:String(config.title ?? 'Счётчики воды'), meters:config.meters.map(m => {
    if (!m || typeof m.entity !== 'string' || !/^sensor\.[a-z0-9_]+$/.test(m.entity)) throw new Error('Выберите сенсор счётчика.');
    if (m.kind !== undefined && !['cold','hot'].includes(m.kind)) throw new Error('kind: cold или hot.');
    if (m.unit !== undefined && !['auto','L','m3'].includes(m.unit)) throw new Error('unit: auto, L или m3.');
    const serial = String(m.serial ?? '').trim();
    if (serial && !/^[A-Za-z0-9][A-Za-z0-9\-\/\. ]{0,39}$/.test(serial)) throw new Error('serial: до 40 символов — буквы, цифры, дефис.');
    return {entity:m.entity, name:String(m.name ?? 'Счётчик'), room:String(m.room ?? '').trim(), kind:m.kind ?? 'cold', unit:m.unit ?? 'auto', serial};
  })};
}

// HA state and its unit are interpreted once, at the rendering boundary.
function reading(state, unit, connected) {
  if (connected === false) return {error:'Нет связи с Home Assistant'};
  if (!state) return {error:'Сенсор не найден'};
  if (['unknown','unavailable',''].includes(state.state)) return {error:'Нет показаний'};
  const value = Number(state.state);
  if (!Number.isFinite(value) || value < 0) return {error:'Некорректное показание'};
  const sourceUnit = unit === 'auto' ? state.attributes.unit_of_measurement : unit;
  const factor = ({L:0.001,l:0.001,'л':0.001,m3:1,'m³':1,'м³':1,'м3':1})[sourceUnit];
  if (factor === undefined) return {error:'Выберите единицу в настройках'};
  const cubic = value * factor;
  if (cubic >= 100000) return {error:'Показание больше шкалы 99999,999 м³'};
  // Discard sub-litre fractions, as on a mechanical register. Absorb FP noise only.
  const litres = Math.floor(cubic * 1000 + 1e-7);
  const digits = String(litres).padStart(8,'0');
  return {digits, text:`${Number(digits.slice(0,5)).toLocaleString('ru-RU')},${digits.slice(5)}`, fraction: (cubic * 10000) % 10};
}

function dialSvg(data, kind, id, serial) {
  const digits = data.digits ?? '––––––––';
  const color = kind === 'hot' ? '#c94b3e' : '#218bc0';
  return `<svg viewBox="0 0 360 330" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="metal${id}" x2="1" y2="1"><stop stop-color="#eceeea"/><stop offset=".28" stop-color="#8c928d"/><stop offset=".47" stop-color="#f7f8f5"/><stop offset=".76" stop-color="#8a908c"/><stop offset="1" stop-color="#dfe2dc"/></linearGradient>
      <radialGradient id="face${id}" cx="40%" cy="32%" r="70%"><stop stop-color="#fffef5"/><stop offset="1" stop-color="#dedfd4"/></radialGradient>
      <linearGradient id="roll${id}" x2="0" y2="1"><stop stop-color="#92978b"/><stop offset=".24" stop-color="#faf9ed"/><stop offset=".64" stop-color="#fffef4"/><stop offset="1" stop-color="#92978b"/></linearGradient>
    </defs>
    <rect x="5" y="141" width="350" height="64" rx="9" fill="#aa8644"/>
    <path d="M13 146v54m8-54v54m7-54v54m304-54v54m7-54v54m7-54v54" stroke="#dcc185" stroke-width="3"/>
    <circle cx="180" cy="166" r="155" fill="url(#metal${id})" stroke="#9b9f97"/>
    <circle cx="180" cy="166" r="143" fill="#353e37"/>
    <circle cx="180" cy="166" r="139" fill="url(#face${id})" stroke="#b2b5a8" stroke-width="3"/>
    <path d="M160 161h41v139h-41z" fill="${color}" opacity=".93"/>
    ${serial ? (() => { const size = Math.max(11, Math.min(23, Math.floor(172 / (serial.length * 0.6)))); const width = Math.min(172, Math.ceil(serial.length * size * 0.6)); return `<text x="180" y="69" text-anchor="middle" font-family="'Courier New',monospace" font-weight="700" font-size="${size}" fill="#2d352e" textLength="${width}" lengthAdjust="spacingAndGlyphs">${escapeHtml(serial)}</text>`; })() : ''}<text x="180" y="${serial ? 81 : 71}" text-anchor="middle" font-size="${serial ? 8.5 : 12}" fill="#7c8275" letter-spacing="${serial ? 2 : 3}">${kind === 'hot' ? 'ГОРЯЧАЯ' : 'ХОЛОДНАЯ'}</text>
    <rect x="65" y="86" width="233" height="49" rx="2" fill="#b8bbab" stroke="#909783"/>
    ${[...digits].map((digit,i)=>`<rect x="${71+i*27}" y="91" width="23" height="38" rx="1" fill="${i < 5 ? `url(#roll${id})` : '#d88d80'}" stroke="#9d9e90"/><text x="${82.5+i*27}" y="120" text-anchor="middle" font-family="'Courier New',monospace" font-weight="700" font-size="31" fill="${i<5?'#252d27':'#651e17'}">${digit}</text>`).join('')}
    <text x="302" y="119" font-size="15" fill="#3d453c">м³</text>
    <circle cx="180" cy="173" r="29" fill="#424c40" stroke="#8b9184" stroke-width="4"/>
    ${Array.from({length:10},(_,i)=>`<path d="M177 149l6 0 3 17-9 0z" fill="#222c25" transform="rotate(${i*36} 180 173)"/>`).join('')}
    <circle cx="180" cy="173" r="10" fill="#1e2b23"/>
    <text x="76" y="173" font-size="12" fill="#4d574a">В·Н  А·V</text><text x="76" y="191" font-size="11" fill="#4d574a">${kind==='hot'?'90':'30'}°C</text><text x="76" y="208" font-size="10" fill="#4d574a">Qn 1,5 м³/ч</text>
    <circle cx="259" cy="190" r="30" fill="#eeeee0" stroke="#a9ad9c"/>
    ${Array.from({length:10},(_,i)=>`<path d="M259 158v5" stroke="#414e3e" transform="rotate(${i*36} 259 190)"/>`).join('')}
    <path d="M255 195l4-29 5 29z" fill="#ba352c" transform="rotate(${(data.fraction??0)*36} 259 190)"/>
    <circle cx="259" cy="190" r="7" fill="#bd3b30"/><text x="259" y="236" text-anchor="middle" font-size="10" fill="#596150">× 0,0001</text>
    <rect x="102" y="251" width="157" height="28" rx="2" fill="#efefe3"/>
    <text x="180" y="272" text-anchor="middle" font-size="23" font-weight="800" letter-spacing="3" fill="#28352c">ITELMA</text>
    <path d="M88 75Q154 16 244 48" stroke="white" stroke-opacity=".48" stroke-width="7" fill="none" stroke-linecap="round"/>
  </svg>`;
}

const styles = `
  :host{display:block}*{box-sizing:border-box}ha-card{display:block;overflow:hidden;padding:24px;background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color,#22352f)}
  h2{font-size:23px;letter-spacing:-.5px;margin:0 0 5px;font-weight:700}.intro{margin:0 0 22px;color:var(--secondary-text-color,#707c76);font-size:14px}
  .room + .room{margin-top:24px}.room-name{font-size:18px;margin:0 0 10px;overflow-wrap:anywhere}
  .meters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:18px}.meter{padding:20px 14px 18px;border:1px solid var(--divider-color,#e2e8e3);border-radius:22px;text-align:center;background:var(--secondary-background-color,#f7f9f5)}
  .name{font-size:19px;font-weight:650;margin:0 0 8px}.kind{display:inline-block;color:var(--water-color);background:var(--water-bg);border-radius:20px;padding:5px 11px;font-size:12px;font-weight:650}
  svg{display:block;width:100%;max-width:340px;margin:4px auto 0;filter:drop-shadow(0 7px 5px #00000012)}
  .number{font-size:clamp(30px,6vw,40px);font-variant-numeric:tabular-nums;font-weight:700;letter-spacing:-1px;line-height:1.2}.unit{font-size:19px;font-weight:500;letter-spacing:0;color:var(--secondary-text-color,#68796d)}
  .serial{margin-top:11px;display:flex;flex-direction:column;gap:1px;line-height:1.25}.serial span{font-size:12px;color:var(--secondary-text-color,#68796d)}.serial b{font-family:'Courier New',monospace;font-size:21px;font-weight:700;letter-spacing:.5px;color:var(--primary-text-color,#22352f);overflow-wrap:anywhere}
  .hint{font-size:12px;color:var(--secondary-text-color,#68796d);margin-top:7px;line-height:1.5}.error{font-size:14px;color:var(--error-color,#b44735);min-height:21px}.footer{font-size:12px;color:var(--secondary-text-color,#68796d);margin-top:18px;line-height:1.5}
  @media(max-width:400px){ha-card{padding:16px}.meters{gap:14px}.meter{padding:17px 10px}.intro{margin-bottom:16px}}
`;
let cardSequence = 0;
class WaterMeterCard extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this._id=++cardSequence;}
  setConfig(config){
    this._config=normalizeConfig(config);
    this._rooms=new Map();
    for(const meter of this._config.meters){
      if(!this._rooms.has(meter.room))this._rooms.set(meter.room,[]);
      this._rooms.get(meter.room).push(meter);
    }
    this.render();
  }
  set hass(hass){this._hass=hass;this.render();}
  getCardSize(){
    if(!this._rooms)return 7;
    return 2+Array.from(this._rooms.values()).reduce((size,meters)=>size+Math.ceil(meters.length/2)*5,0);
  }
  static getConfigElement(){return document.createElement('water-meter-card-editor');}
  static getStubConfig(hass){const sensors=Object.values(hass.states).filter(s=>s.entity_id.startsWith('sensor.')&&s.attributes.device_class==='water');return {type:'custom:water-meter-card',title:'Счётчики воды',meters:[{entity:sensors[0]?.entity_id??'sensor.water_meter',name:'Ванная',kind:'cold',unit:'auto'}]};}
  render(){
    if(!this._config || !this._hass)return;
    let meterIndex=0;
    const sections=Array.from(this._rooms,([room,meters])=>{
      const heading=room || (this._rooms.size>1 ? 'Без комнаты' : '');
      const content=meters.map(m=>{
        const i=meterIndex++;
        const state=this._hass.states[m.entity];const data=reading(state,m.unit,this._hass.connected);
        const date=state?.last_updated ? new Date(state.last_updated) : null;
        const updated=date && Number.isFinite(date.getTime()) ? date.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '—';
        return `<article class="meter" style="--water-color:${m.kind==='hot'?'#b74136':'#147bac'};--water-bg:${m.kind==='hot'?'#fce9e4':'#e1f1fa'}" aria-label="${escapeHtml(m.name)}: ${escapeHtml(data.error??data.text+' м³')}"><div class="name">${escapeHtml(m.name)}</div><span class="kind">${m.kind==='hot'?'Горячая вода':'Холодная вода'}</span>${dialSvg(data,m.kind,`${this._id}-${i}`,m.serial)}<div class="number">${data.text??'—'} <span class="unit">м³</span></div>${data.error?`<div class="error" role="status">${data.error}</div>`:`${m.serial?`<div class="serial"><span>Серийный номер</span><b>${escapeHtml(m.serial)}</b></div>`:''}<div class="hint">Целые м³: <b>${Number(data.digits.slice(0,5))}</b><br>Обновление в HA: ${updated}</div>`}</article>`;
      }).join('');
      return `<div class="room">${heading?`<h3 class="room-name">${escapeHtml(heading)}</h3>`:''}<div class="meters">${content}</div></div>`;
    }).join('');
    this.shadowRoot.innerHTML=`<style>${styles}</style><ha-card><h2>${escapeHtml(this._config.title)}</h2><p class="intro">Показания счётчиков · м³</p>${sections}<div class="footer">Чёрные цифры — целые м³. Красные — литры.<br>Для передачи целых кубометров используйте чёрные цифры.</div></ha-card>`;
  }
}

class WaterMeterEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});}
  setConfig(config){this._config=normalizeConfig(config);this.render();}
  set hass(hass){const initial=!this._hass;this._hass=hass;if(initial)this.render();}
  render(){
    if(!this._config)return;
    const config=this._config;
    this.shadowRoot.innerHTML=`<style>:host{display:block}*{box-sizing:border-box}label{display:block;margin:12px 0;font-size:14px}input,select,button{font:inherit;color:var(--primary-text-color,#222);background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#bbb);border-radius:8px;padding:10px;width:100%;margin-top:5px}fieldset{border:1px solid var(--divider-color,#bbb);border-radius:12px;margin:16px 0;padding:12px;min-width:0}button{cursor:pointer}button:disabled{opacity:.4}small{line-height:1.5;display:block}</style><label>Название карточки<input data-key="title" value="${escapeHtml(config.title)}"></label>${config.meters.map((m,i)=>`<fieldset><legend>Счётчик ${i+1}</legend><label>Сенсор<input list="entities" data-index="${i}" data-key="entity" value="${escapeHtml(m.entity)}"></label><label>Комната<input list="rooms" data-index="${i}" data-key="room" value="${escapeHtml(m.room)}" placeholder="Например, Ванная"></label><label>Подпись<input data-index="${i}" data-key="name" value="${escapeHtml(m.name)}"></label><label>Серийный номер<input data-index="${i}" data-key="serial" value="${escapeHtml(m.serial)}" maxlength="40" placeholder="Например, 05-520564-MA"></label><label>Тип воды<select data-index="${i}" data-key="kind"><option value="cold" ${m.kind==='cold'?'selected':''}>Холодная</option><option value="hot" ${m.kind==='hot'?'selected':''}>Горячая</option></select></label><label>Единица исходного сенсора<select data-index="${i}" data-key="unit">${[['auto','Из атрибутов сенсора'],['L','Литры (L)'],['m3','Кубометры (м³)']].map(([v,t])=>`<option value="${v}" ${m.unit===v?'selected':''}>${t}</option>`).join('')}</select></label><button data-remove="${i}" ${config.meters.length===1?'disabled':''}>Удалить счётчик</button></fieldset>`).join('')}<datalist id="rooms">${[...new Set(config.meters.map(m=>m.room).filter(Boolean))].map(room=>`<option value="${escapeHtml(room)}"></option>`).join('')}</datalist><datalist id="entities">${Object.keys(this._hass?.states??{}).filter(id=>id.startsWith('sensor.')).sort().map(id=>`<option value="${escapeHtml(id)}">`).join('')}</datalist><button id="add">Добавить счётчик</button><p id="error" role="alert"></p><small>Тип воды выбирается вручную. Для нового счётчика укажите существующий entity_id.</small>`;
    this.shadowRoot.querySelectorAll('[data-key]').forEach(input=>input.addEventListener('change',()=>{
      const next={...config,meters:config.meters.map(m=>({...m}))};
      if(input.dataset.index===undefined)next.title=input.value;
      else next.meters[Number(input.dataset.index)][input.dataset.key]=input.value;
      if(input.dataset.key==='entity'&&!/^sensor\.[a-z0-9_]+$/.test(input.value)){this.shadowRoot.querySelector('#error').textContent='Введите entity_id вида sensor.name';return;}
      if(input.dataset.key==='serial'&&input.value.trim()&&!/^[A-Za-z0-9][A-Za-z0-9\-\/\. ]{0,39}$/.test(input.value.trim())){this.shadowRoot.querySelector('#error').textContent='Серийный номер: до 40 символов — буквы, цифры, дефис.';return;}
      this.update(next);
    }));
    this.shadowRoot.querySelectorAll('[data-remove]').forEach(button=>button.addEventListener('click',()=>this.update({...config,meters:config.meters.filter((_,i)=>i!==Number(button.dataset.remove))})));
    this.shadowRoot.querySelector('#add').addEventListener('click',()=>this.update({...config,meters:[...config.meters,{entity:'sensor.water_meter',name:'Новый счётчик',kind:'cold',unit:'auto',serial:''}]}));
  }
  update(config){this._config=normalizeConfig(config);this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:this._config},bubbles:true,composed:true}));this.render();}
}
customElements.define('water-meter-card',WaterMeterCard);
customElements.define('water-meter-card-editor',WaterMeterEditor);
window.customCards=window.customCards||[];
window.customCards.push({type:'water-meter-card',name:'Счётчики воды',description:'Счётчики ITELMA с показаниями на циферблате. Горячая и холодная вода настраиваются вручную.',preview:true});
