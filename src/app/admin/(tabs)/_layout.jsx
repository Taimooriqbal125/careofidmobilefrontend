import { RoleTabs } from '@/components/RoleTabs';
const tabs = [
  { name: 'index', title: 'Dashboard', icon: 'grid' },
  { name: 'users', title: 'Users', icon: 'people' },
  { name: 'settings', title: 'Settings', icon: 'settings' },
];
export default function AdminLayout() { return <RoleTabs role="admin" tabs={tabs} />; }
