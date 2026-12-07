import { state, storageNotice, campusURL } from './student.js';
import { prompts, respond } from './agent.js';
import { el, button, link } from './ui.js';

const box = document.querySelector('#chatbox');
const input = document.querySelector('#question');
const sidebar = document.querySelector('#sidebar');
const toggle = document.querySelector('#toggle-sidebar');

function message(who, body, choices = []) {
  const entry = el('div', undefined, 'message ' + who);
  const avatar = el(
    'div',
    undefined,
    'avatar' + (who === 'user' ? ' user-avatar' : '')
  );
  const img = el('img');
  img.alt = '';
  img.src = 'images/' + (who === 'user' ? 'user' : 'bot') + '-icon.png';
  avatar.append(img);
  const content = el(
    'div',
    undefined,
    who === 'user' ? 'text user-text' : 'text'
  );
  content.append(el('strong', who === 'user' ? 'You: ' : 'SPA: '), body);
  if (choices.length) {
    const list = el('div', undefined, 'choices');
    list.append(...choices);
    content.append(list);
  }
  entry.append(avatar, content);
  box.append(entry);
  box.scrollTop = box.scrollHeight;
}
function answer(result) {
  const choices = result.links.map(([title, route, fields]) =>
    link(title, campusURL(route, fields))
  );
  if (result.action) {
    const confirm = button(result.action.label, () => {
      try {
        const response = result.action.run();
        confirm.disabled = true;
        cancel.remove();
        answer(response);
      } catch (error) {
        message('bot', error.message);
      }
    });
    const cancel = button('Cancel', () => {
      confirm.remove();
      cancel.remove();
      message('bot', 'Canceled.');
    });
    choices.push(confirm, cancel);
  }
  message('bot', result.text, choices);
}
function setSidebar(open, restore = true) {
  sidebar.classList.toggle('active', open);
  sidebar.inert = !open;
  toggle.setAttribute('aria-expanded', String(open));
  if (open) document.querySelector('#close').focus();
  else if (restore) toggle.focus();
}
toggle.onclick = () => setSidebar(sidebar.inert);
document.querySelector('#close').onclick = () => setSidebar(false);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !sidebar.inert) setSidebar(false);
});
const suggestions = document.querySelector('#questions-list');
for (const text of prompts)
  suggestions.append(
    button(text, () => {
      input.value = text;
      setSidebar(false, false);
      input.focus();
    })
  );
document.querySelector('#ask').onsubmit = (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  message('user', text);
  input.value = '';
  input.focus();
  answer(respond(text));
};
input.onkeydown = (e) => {
  if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229))
    e.preventDefault();
};
const profile = state().profile;
message(
  'bot',
  'Hi ' +
    profile.preferred +
    '. Ask for your daily briefing or use “Add task:” to put something on your list.' +
    (storageNotice ? ' ' + storageNotice : ''),
  [link('Open workspace', campusURL('overview'))]
);
input.disabled = false;
document.querySelector('.send-btn').disabled = false;
toggle.disabled = false;
