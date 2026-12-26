import {CHARACTER_ART} from './illustrations.js';
import {specialties} from './unlocks.js';
import {attributeIcon} from './attribute-icons.js';
import {GLYPHS} from './glyphs.js';
import {tileTypes} from './field-guide.js';

export function showUnlockDialog(dialog,{recruit,glyph,wire,forge,stash}){
 const hero=specialties[recruit];
 dialog.style.setProperty('--tint','#ffcf80');
 dialog.innerHTML=`<header><strong id="unlock-title">Grand Heist Rewards</strong></header>
 ${hero?`<img src="${CHARACTER_ART[recruit].base.idle[0]}" alt="">
 <h2>${hero.fullName}</h2><p>${hero.effect}</p>${hero.detail?`<p>${hero.detail}</p>`:''}`:''}
 <div class="gains">${glyph?'<span>'+attributeIcon(glyph)+GLYPHS[glyph].label+'</span>':''}
 ${tileTypes[wire]?tileTypes[wire].name:forge?'Forge':''} <span>+${stash} Stash slots</span></div>
 <p class="doubled">${attributeIcon('treasure')} Pack Power +1 Lv</p>
 <form method="dialog"><button class="primary" autofocus>Continue</button></form>`;
 dialog.showModal();
}
