import { Metadata } from 'next';
import { SmartWorkbench } from '@/components/workbench/SmartWorkbench';

export const metadata: Metadata = {
  title: 'Workbench | Inventory Control',
  description: 'Dashboard personalisasi untuk tugas dan insight inventory Anda.',
};

export default function WorkbenchPage() {
  return (
    <div className="flex flex-col flex-1 p-4 md:p-6 lg:p-8">
      <SmartWorkbench />
    </div>
  );
}
