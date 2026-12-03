import Aurelia, { refs } from 'aurelia';
import { RouterConfiguration } from '@aurelia/router';
import { App } from './app';
import { Counter } from './components/counter';
import { UserCard } from './components/user-card';
import { PlainNote } from './components/plain-note';
import { ToggledPanel } from './components/toggled-panel';
import { ShadowCard } from './components/shadow-card';
import { ShadowChild } from './components/shadow-child';
import { NavBar } from './components/nav-bar';

const params = new URLSearchParams(location.search);

if (params.has('hideProp')) {
  refs.hideProp = true;
}

const delayStart = Number(params.get('delayStart') ?? 0);

function start() {
  const au = new Aurelia().register(Counter, UserCard, PlainNote, ToggledPanel, ShadowCard, ShadowChild);
  // ?noRouter leaves <nav-bar> and <au-viewport> as unknown, inert elements
  if (!params.has('noRouter')) au.register(RouterConfiguration, NavBar);
  au.app(App).start();
}

if (delayStart > 0) {
  setTimeout(start, delayStart);
} else {
  start();
}
