import { DemoScreen } from '@/components/DemoScreen';

export default function YouractivityScreen() {
  return <DemoScreen role="user" title="Your activity" description="Keep track of what matters to you." items={ ['Recent activity will appear here.', 'No activity has been added yet.'] } />;
}
