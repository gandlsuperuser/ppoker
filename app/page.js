import Table from './table';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <Table
      cfrEnabled={
        !!(process.env.PPOKER_CFR_URL && process.env.PPOKER_CFR_TOKEN)
      }
    />
  );
}
