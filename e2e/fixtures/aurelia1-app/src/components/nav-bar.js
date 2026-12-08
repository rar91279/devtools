import { Router } from 'aurelia-router';

export class NavBar {
  static inject = [Router];

  constructor(router) {
    this.router = router;
    this.leak = new URLSearchParams(location.search).has('leak');
  }
}
