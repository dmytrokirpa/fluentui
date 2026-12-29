import { defineAll } from '../../src/fast/index';
import { ready } from '../ready';

await defineAll();

const form = document.querySelector('form')!;
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new URLSearchParams(new FormData(form) as never);
  // What a server would answer.
  document
    .querySelector('#email')!
    [data.get('email') === 'taken@example.com' ? 'setAttribute' : 'removeAttribute']('error', 'This address is taken');
  document.querySelector('output')!.textContent = data.toString();
});

ready();
