import { RoleTabs } from '@/components/RoleTabs';
const tabs = [
  { name: 'index', title: 'COID', icon: 'C' },
  { name: 'activity', title: 'Activity', icon: '?' },
  { name: 'profile', title: 'Profile', icon: '?' },
];
export default function UserLayout() { return <RoleTabs role="user" tabs={tabs} />; }
