// Ten debugging jobs for an agent. The fault of job n is in src/shop of both fixtures and shows with ?fault=<n>

export const MAX_CALLS = 5;
export const MAX_CHARACTERS = 20_000;

export interface JobSession {
  version: number;
  tool: (name: string, args?: Record<string, unknown>) => Promise<any>;
  /** a click of the user, which counts as no call */
  click: (selector: string) => Promise<void>;
  wait: (ms: number) => Promise<void>;
}

export interface AgentJob {
  fault: number;
  /** the module in src/shop of both fixtures that ?fault=<fault> opens */
  file: string;
  /** a component beside the fault, by the name a build keeps */
  component: string;
  job: string;
  /** what a user asks; it names what they see and never the reason */
  ask: string;
  /** what a right answer has to say, to judge a model's answer by */
  expect: string;
  /** a text the page shows, or does not show, because of the fault */
  shows?: string;
  lacks?: string;
  /** the shortest way to the answer */
  solve: (session: JobSession) => Promise<unknown>;
  /** the words of the last answer that name the place and the reason */
  answer: (version: number) => RegExp[];
  /** the version whose answers leave out the reason, and what is missing: the job is not solved there */
  gap?: { version: number; missing: string };
}

interface Node { id: string; name: string; children: Node[] }
const flat = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...flat(node.children)]);

async function idOf({ tool }: JobSession, name: string): Promise<string> {
  const found = flat((await tool('aurelia_component_tree')).components).find((node) => node.name === name);
  if (!found) throw new Error(`No ${name} on the page`);
  return found.id;
}

const read = ({ tool }: JobSession, area: string, id?: string) => tool('aurelia_read', { area, ...(id && { id }) });

export const JOBS: AgentJob[] = [
  {
    fault: 1,
    file: 'delivery',
    component: 'delivery-picker',
    job: 'A stale value',
    ask: 'I press Express, but the page still says "Standard, 3 days". Why?',
    expect: 'delivery-picker: its field method is read only inside the method label(), which the template calls, so Aurelia does not observe it.',
    shows: 'Delivery: Standard, 3 days',
    solve: async (session) => {
      await session.click('.express');
      await read(session, 'reactivity', await idOf(session, 'delivery-picker'));
    },
    answer: () => [/"names":\["method"\]/, /Not observed: changing it does not update the view/, /inside a method called from the template/],
  },
  {
    fault: 2,
    file: 'voucher',
    component: 'voucher-box',
    job: 'The writer of a wrong value',
    ask: 'I have 3 notebooks in my basket. When I press Apply voucher, there is only 1 left. Which code changes the quantity?',
    expect: 'The click on Apply voucher: voucher-box apply() calls redeem() of the basket, whose settle() cuts quantity to perCustomer (1).',
    shows: 'Notebooks: 1',
    solve: async (session) => {
      const id = await idOf(session, 'quantity-field');
      await session.tool('aurelia_timeline', { action: 'start', watch: `${id}.basket.quantity` });
      await session.click('.voucher');
      await session.tool('aurelia_timeline', { action: 'rows' });
    },
    // Aurelia 1 reports the change later, so the click and its handler are all there is
    answer: (version) => [/"oldValue":3,"newValue":1/, /"handler":"apply\(\)"/, /"label":"click button\.voucher/, ...(version === 2 ? [/"stack":"[^"]*settle/] : [])],
  },
  {
    fault: 3,
    file: 'offers',
    component: 'member-offer',
    job: 'A missing component',
    ask: 'Ann is a member, so the page should show the offer for members. It does not. Why?',
    expect: 'The if around member-offer reads customer.isMember, and customer has no isMember, only memberSince.',
    lacks: 'off for members',
    solve: async (session) => {
      const id = await idOf(session, 'app');
      const { controllers } = await read(session, 'template', id);
      const { condition } = controllers.find(({ name }: { name: string }) => name === 'if');
      // on Aurelia 2 the bindings beside it have its value
      if (session.version === 1) await session.tool('aurelia_component_state', { id, path: condition });
    },
    answer: (version) => (version === 2 ? [/"binding":"value\.bind=\\"customer\.isMember\\"","value":"undefined"/, /"name":"if","condition":"customer\.isMember"/] : [/^\{"value":"undefined"\}$/]),
  },
  {
    fault: 4,
    file: 'basket',
    component: 'basket-lines',
    job: 'A dead click',
    ask: 'The Remove button in the basket does nothing. Why?',
    expect: 'basket-lines: the button calls removeLine(line), but the class has no removeLine; its method is called remove.',
    shows: 'Notebook',
    solve: async (session) => {
      const id = await idOf(session, 'basket-lines');
      await session.tool('aurelia_timeline', { action: 'start' });
      await session.click('.remove');
      const { rows } = await session.tool('aurelia_timeline', { action: 'rows', layer: 'events' });
      const [name] = rows.at(-1).detail.handler.split('(');
      await session.tool('aurelia_component_state', { id, path: name });
    },
    answer: () => [/Nothing at removeLine on aui-\d+/],
  },
  {
    fault: 5,
    file: 'prices',
    component: 'price-list',
    job: 'A page that hangs',
    ask: 'I click Prices, but the exchange rate never appears. What is the page waiting for?',
    expect: 'A promise that never settles: rateOf("CHF") of the rate service, awaited in binding() of currency-note (Aurelia 1: canActivate() of price-list).',
    lacks: '1 EUR =',
    solve: async (session) => {
      if (session.version === 2) {
        await session.click('.prices');
        await session.wait(1000);
        await session.tool('aurelia_issues');
        return;
      }
      await session.tool('aurelia_profiler', { action: 'start' });
      await session.click('.prices');
      await session.wait(1000);
      await session.tool('aurelia_profiler', { action: 'stop' });
    },
    answer: (version) => (version === 2
      ? [/"kind":"Stuck activation"/, /"waitingFor":\{"componentId":"aui-\d+","name":"currency-note"\}/, /promise that never settles/]
      : [/Navigation to \/prices/, /"name":"price-list","ms":[\d.]+,"own":[\d.]+,"waiting":\d{3,}/]),
  },
  {
    fault: 6,
    file: 'account',
    component: 'invoice-list',
    job: 'A wrong navigation',
    ask: 'I click Invoices and end up on Orders. Why?',
    expect: 'The guard of invoice-list (canLoad, Aurelia 1: canActivate) sends the user to orders, because their roles hold billing and not accounting.',
    shows: 'No open orders',
    solve: async (session) => {
      await session.tool('aurelia_timeline', { action: 'start' });
      await session.click('.invoices');
      await session.tool('aurelia_timeline', { action: 'rows', layer: 'navigation' });
      await read(session, 'router');
    },
    answer: (version) => (version === 2
      ? [/"current":\{"path":"orders"/, /"hooks":\[\{"name":"canLoad","owner":"invoice-list"/]
      : [/"current":\{"path":"orders"/, /"component":"shop\/invoice-list"[^[\]]*"children":\[\][^[\]]*"hooks":null/]),
    gap: { version: 1, missing: 'the guard canActivate of invoice-list, because the router area knows the hooks of the open route only' },
  },
  {
    fault: 7,
    file: 'basket-store',
    component: 'basket-actions',
    job: 'A wrong store state',
    ask: 'I add a pencil, say it is a gift and remove the last product. Then my 10 % discount is gone. Which action does that?',
    expect: 'The action removeLine: it starts from the empty state, so discount goes from 10 to 0 and note is lost too.',
    shows: ', 0 % discount',
    solve: async (session) => {
      await session.tool('aurelia_timeline', { action: 'start' });
      for (const button of ['.add', '.gift', '.remove']) await session.click(button);
      const { store, actions } = await read(session, 'store');
      const most = actions.reduce((top: any, next: any) => ((next.changes ?? 0) > (top.changes ?? 0) ? next : top));
      await read(session, 'store', `${store}#${most.index}`);
    },
    answer: () => [/removeLine/, /"path":"discount","before":10,"after":0/],
  },
  {
    fault: 8,
    file: 'products',
    component: 'price-tag',
    job: 'A slow click',
    ask: 'Show all products takes too long for 30 products. What is slow?',
    expect: 'binding() of price-tag (Aurelia 1: bind()): it makes 400 number formats for each price.',
    shows: 'Product 30',
    solve: async (session) => {
      await session.tool('aurelia_profiler', { action: 'start' });
      await session.click('.all');
      await session.tool('aurelia_profiler', { action: 'stop' });
    },
    answer: () => [/click → showAll\(\)/, /"name":"price-tag","ms":[\d.]+,"own":(?!0,)/],
  },
  {
    fault: 9,
    file: 'order',
    component: 'order-chat',
    job: 'Growing memory',
    ask: 'The memory of this page grows each time I open and close Chat. What is not released?',
    expect: 'order-chat: the listener on window for "online", added in attached(), is never removed; only "offline" is.',
    solve: async (session) => {
      const trip = async () => {
        await session.click('.toggle');
        await session.click('.toggle');
      };
      await session.tool('aurelia_memory', { action: 'start' });
      await trip();
      await session.tool('aurelia_memory', { action: 'next' });
      await trip();
      await session.tool('aurelia_memory', { action: 'finish' });
    },
    answer: () => [/"name":"order-chat"/, /Still listening on window for \\"online\\" \(added in attached\(\)\)/],
  },
  {
    fault: 10,
    file: 'newsletter',
    component: 'sign-up',
    job: 'A form that says nothing',
    ask: 'I press Save without an email address and nothing happens, not even a message. Why?',
    expect: 'sign-up: validation runs and finds "Email is required.", but nothing shows it, because the controller has no renderer.',
    lacks: 'Email is required',
    solve: async (session) => {
      await session.click('.save');
      await read(session, 'forms');
    },
    answer: () => [/"component":"sign-up"/, /"renderers":\[\]/, /"property":"email","message":"Email is required\."/],
  },
];
