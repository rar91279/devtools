import { guardFixtures, previewFixture, v1Fixture } from '../global-setup';

export default () => guardFixtures([previewFixture(4176, 'dist-docs'), v1Fixture(4175)]);
