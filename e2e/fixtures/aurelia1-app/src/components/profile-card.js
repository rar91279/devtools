import { autoinject, lazy, observable } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';
import { ApiClient } from '../services';

// ?profile=slow keeps the page busy in the hook, so this component is behind a long frame
const slow = new URLSearchParams(location.search).get('profile') === 'slow';
const work = () => {
  const until = performance.now() + 200;
  while (slow && performance.now() < until);
};

// tsc 5 output (experimentalDecorators, emitDecoratorMetadata, target es2017) of
// `@autoinject() export class ProfileCard { stepChanges = 0; @observable step = 1; constructor(private ea: EventAggregator, @lazy(ApiClient) private getApi: () => ApiClient) {} stepChanged() { this.stepChanges++; } }`
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
let ProfileCard = class ProfileCard {
    constructor(ea, getApi) {
        this.ea = ea;
        this.getApi = getApi;
        this.rows = [];
        this.stepChanges = 0;
        this.step = 1;
    }
    stepChanged() {
        this.stepChanges++;
    }
    // Its bindings update inside its own activation: the Profiler counts that time once, in Updates
    bind() {
        work();
        this.rows = Array.from({ length: 1000 }, (_, i) => i);
    }
};
__decorate([
    observable,
    __metadata("design:type", Object)
], ProfileCard.prototype, "step", void 0);
ProfileCard = __decorate([
    autoinject(),
    __param(1, lazy(ApiClient)),
    __metadata("design:paramtypes", [EventAggregator, Function])
], ProfileCard);
export { ProfileCard };
