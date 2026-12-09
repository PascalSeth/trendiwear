import React from 'react';
import { CategoryTable } from './CategoryDataTable';

export default function CategoryPage() {
  return (
    <div className="w-full min-h-full bg-[#F8FAFC]">
      <div className="w-full max-w-7xl mx-auto p-4 sm:p-6">
        <CategoryTable />
      </div>
    </div>
  );
}
