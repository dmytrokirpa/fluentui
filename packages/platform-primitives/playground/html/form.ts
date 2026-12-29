import { install } from '../../src/html/index';
import { ready } from '../ready';

install(document);

const email = document.querySelector<HTMLInputElement>('#email')!;
const form = document.querySelector('form')!;
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new URLSearchParams(new FormData(form) as never);
  // What a server would answer.
  email.setCustomValidity(data.get('email') === 'taken@example.com' ? 'This address is taken' : '');
  email.reportValidity();
  document.querySelector('output')!.textContent = data.toString();
});

email.addEventListener('input', () => email.setCustomValidity(''));

ready();
