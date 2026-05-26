import { BacklinksPanel } from './BacklinksPanel';
import { OutlinePanel } from './OutlinePanel';
import { TagsPanel } from './TagsPanel';
import { RecoveryPanel } from './RecoveryPanel';
import styles from './RightSidebar.module.css';

export function RightSidebar(): React.ReactElement {
  return (
    <div className={styles.root}>
      <BacklinksPanel />
      <OutlinePanel />
      <TagsPanel />
      <RecoveryPanel />
    </div>
  );
}
