import { FeaturesPanel } from '../../components/settings/FeaturesPanel';
import { SettingsPageHeader, useSettingsOutlet } from './SettingsLayout';

/** Features for the church default or one branch (ST4). The branch workspace shows the same panel. */
export default function FeaturesPage() {
  const { scope, setScope, scopeOptions } = useSettingsOutlet();
  return (
    <>
      <SettingsPageHeader
        title="Branch features"
        intro={scope === 'church' ? 'The church default. Branches inherit it unless they are customised.' : 'Which features this branch has. Turning one off hides it; nothing is deleted.'}
        scope={scope}
        options={scopeOptions('features')}
        onScope={setScope}
      />
      <FeaturesPanel scope={scope} />
    </>
  );
}
