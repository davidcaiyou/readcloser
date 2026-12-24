'use strict';
(() => {
  const buddy = document.getElementById('bookBuddy');
  if (!buddy) return;
  buddy.innerHTML = `<svg viewBox="0 0 180 140" aria-hidden="true" focusable="false">
    <ellipse cx="90" cy="125" rx="59" ry="5" fill="var(--green)" opacity=".11"/>
    <g class="buddy-body">
      <path d="M71 39Q51 25 32 29L33 7Q60 8 71 39" fill="#94af7b"/>
      <path d="M69 39Q65 21 44 16" stroke="#456950" stroke-width="2"/>
      <path d="M71 38Q67 12 93 6Q95 27 71 38" fill="#5e8c6e"/>
      <path d="M14 42Q56 31 90 49Q124 31 166 42V112Q127 105 96 119H84Q53 105 14 112Z" fill="#326250" stroke="#244e42" stroke-width="3"/>
      <path d="M20 39Q53 25 90 44Q127 25 160 39V105Q121 98 90 114Q59 98 20 105Z" fill="#e7d6af" stroke="#ad9c74" stroke-width="1.4"/>
      <path d="M48 94V120L56 114L64 120V94" fill="#cf754a"/>
      <path d="M25 32Q58 21 90 42V109Q59 91 25 99Z" fill="#fff7e1"/>
      <path d="M90 42Q122 21 155 32V99Q121 91 90 109Z" fill="#fffbee"/>
      <path d="M90 42V109" stroke="#eadcbd" stroke-width="2"/>
      <g class="buddy-page"><path d="M90 42Q122 21 155 32V99Q121 91 90 109Z" fill="#fffbee" stroke="#eadcbd"/></g>
      <g fill="#eaa583" opacity=".65"><ellipse cx="46" cy="77" rx="8" ry="4"/><ellipse cx="134" cy="77" rx="8" ry="4"/></g>
      <g class="buddy-eyes" fill="#23493f">
        <ellipse cx="62" cy="63" rx="6" ry="8"/><ellipse cx="118" cy="63" rx="6" ry="8"/>
        <g fill="#fff"><circle cx="64" cy="60" r="2"/><circle cx="120" cy="60" r="2"/></g>
      </g>
      <path class="buddy-smile" d="M81 77Q90 88 99 77" stroke="#23493f" stroke-width="3.5"/>
    </g>
  </svg>`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const eyes = buddy.querySelector('.buddy-eyes');
  let frame;
  function reset() {
    cancelAnimationFrame(frame);
    eyes.style.removeProperty('translate');
  }
  window.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType==='touch' || !buddy.closest('dialog[open].idle')) return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const rect=buddy.getBoundingClientRect();
      const x=event.clientX-rect.left-rect.width/2;
      const y=event.clientY-rect.top-rect.height/2;
      const distance=Math.max(85,Math.hypot(x,y));
      eyes.style.translate=(5*x/distance)+'px '+(4*y/distance)+'px';
    });
  },{passive:true});
  document.addEventListener('pointerleave',reset);
  reduced.addEventListener('change',reset);
  buddy.addEventListener('click',()=>{
    if (reduced.matches) return;
    buddy.classList.remove('delighted');
    void buddy.offsetWidth;
    buddy.classList.add('delighted');
  });
  buddy.addEventListener('animationend',event=>{
    if(event.animationName==='buddy-hop') buddy.classList.remove('delighted');
  });
})();
