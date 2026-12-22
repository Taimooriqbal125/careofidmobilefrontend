import { DemoScreen } from '@/components/DemoScreen';

export default function ManageusersScreen() {
  return <DemoScreen role="admin" title="Manage users" description="A place to review and manage users." items={ ['User records will appear here.', 'User-management APIs are not connected yet.'] } />;
}
