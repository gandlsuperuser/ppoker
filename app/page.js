import Table from './table';
import { trainingAvailable } from '../lib/training-db.mjs';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <Table
      trainingEnabled={trainingAvailable()}
      cfrEnabled={
        !!(process.env.PPOKER_CFR_URL && process.env.PPOKER_CFR_TOKEN)
      }
    />
  );
}
