import { RoleTabs } from '@/components/RoleTabs';
const tabs = [
  { name: 'index', title: 'Dashboard', icon: '?' },
  { name: 'users', title: 'Users', icon: '?' },
  { name: 'settings', title: 'Settings', icon: '?' },
];
export default function AdminLayout() { return <RoleTabs role="admin" tabs={tabs} />; }
