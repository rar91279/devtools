export class App {
  configureRouter(config, router) {
    config.title = 'Aurelia 1 Fixture';
    config.options.pushState = true;
    config.options.root = '/';
    config.map([
      { route: ['', 'home'], name: 'home', moduleId: 'routes/home.js', title: 'Home', nav: true },
      { route: 'about', name: 'about', moduleId: 'routes/about.js', title: 'About', nav: true },
    ]);
    this.router = router;
  }
}
