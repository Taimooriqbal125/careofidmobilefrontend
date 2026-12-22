import { RoleTabs } from '@/components/RoleTabs';
const tabs = [
  { name: 'index', title: 'COID', icon: 'id-card' },
  { name: 'activity', title: 'Requests', icon: 'list' },
  { name: 'profile', title: 'Profile', icon: 'person' },
];
export default function UserLayout() { return <RoleTabs role="user" tabs={tabs} />; }
