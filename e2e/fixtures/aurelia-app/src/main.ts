import Aurelia, { refs } from 'aurelia';
import { App } from './app';
import { Counter } from './components/counter';
import { UserCard } from './components/user-card';

const params = new URLSearchParams(location.search);

if (params.has('hideProp')) {
  refs.hideProp = true;
}

const delayStart = Number(params.get('delayStart') ?? 0);

function start() {
  new Aurelia()
    .register(Counter, UserCard)
    .app(App)
    .start();
}

if (delayStart > 0) {
  setTimeout(start, delayStart);
} else {
  start();
}
