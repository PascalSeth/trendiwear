'use client';

import React from 'react';
import ServicesDataTable from './DataTable';
import { AccessControlWrapper } from '@/app/dashboard/components/AccessControlWrapper';

export default function ServicesPage() {
  return (
    <AccessControlWrapper requiredPermission="ADD_SERVICE">
      <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 pb-10 space-y-5">
        <ServicesDataTable />
      </div>
    </AccessControlWrapper>
  );
}
