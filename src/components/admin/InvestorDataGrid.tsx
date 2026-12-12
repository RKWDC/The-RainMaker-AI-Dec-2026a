import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  ColumnDef,
  getSortedRowModel,
  getPaginationRowModel,
  SortingState,
  VisibilityState,
  ColumnOrderState,
  PaginationState,
} from '@tanstack/react-table';
import { Investor } from '../../types';
import { 
  GripVertical, Settings2, Check, X, Search, 
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  ExternalLink, Filter, Sparkles
} from 'lucide-react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  type DragEndEvent,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToHorizontalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// --- Editable Cell Component ---
const EditableCell = ({ getValue, row, column, table }: any) => {
  const initialValue = getValue();
  const [value, setValue] = useState(initialValue);
  const [isEditing, setIsEditing] = useState(false);

  // If initialValue changes externally, sync it
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  const onBlur = () => {
    setIsEditing(false);
    if (value !== initialValue) {
      table.options.meta?.updateData(row.original.id, column.id, value);
    }
  };

  if (isEditing) {
    return (
      <input
        value={value || ''}
        onChange={e => setValue(e.target.value)}
        onBlur={onBlur}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        className="w-full px-2 py-1 text-xs border border-blue-400 rounded bg-white shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
        autoFocus
      />
    );
  }

  return (
    <div 
      className="w-full h-full min-h-[1.5rem] cursor-text truncate px-1 rounded hover:bg-slate-100 transition-colors flex items-center"
      onDoubleClick={() => setIsEditing(true)}
      title="Double click to edit"
    >
      {value || <span className="text-slate-400 italic">Empty</span>}
    </div>
  );
};

// --- Sortable Header Component ---
const SortableHeader = ({ header, table }: any) => {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    id: header.column.id,
  });

  const style = {
    opacity: isDragging ? 0.8 : 1,
    position: 'relative' as const,
    transform: CSS.Translate.toString(transform),
    transition,
    width: header.getSize(),
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <th
      ref={setNodeRef}
      style={style}
      className="relative px-3.5 py-3 bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 text-xs text-left group whitespace-nowrap select-none"
    >
      <div className="flex items-center gap-1">
        <button {...attributes} {...listeners} className="cursor-grab hover:bg-slate-200 p-0.5 rounded opacity-40 group-hover:opacity-100 transition-opacity">
          <GripVertical className="w-3 h-3 text-slate-500" />
        </button>
        <div 
          className="flex-1 cursor-pointer select-none font-bold text-slate-700 hover:text-indigo-600 transition-colors"
          onClick={header.column.getToggleSortingHandler()}
        >
          {flexRender(header.column.columnDef.header, header.getContext())}
          {{
            asc: ' ↑',
            desc: ' ↓',
          }[header.column.getIsSorted() as string] ?? null}
        </div>
      </div>
      
      {/* Resizer */}
      <div
        onMouseDown={header.getResizeHandler()}
        onTouchStart={header.getResizeHandler()}
        className={`absolute right-0 top-0 h-full w-1.5 cursor-col-resize select-none touch-none hover:bg-indigo-400 ${header.column.getIsResizing() ? 'bg-indigo-600' : 'bg-transparent'}`}
      />
    </th>
  );
};

interface Props {
  data: Investor[];
  selectedIds: string[];
  onSelectToggle: (id: string, checked: boolean) => void;
  onSelectAllToggle: (checked: boolean) => void;
  onUpdateInvestor: (id: string, field: string, value: any) => Promise<void>;
  pagination?: PaginationState;
  onPaginationChange?: React.Dispatch<React.SetStateAction<PaginationState>>;
}

export default function InvestorDataGrid({ 
  data, 
  selectedIds, 
  onSelectToggle, 
  onSelectAllToggle, 
  onUpdateInvestor,
  pagination: controlledPagination,
  onPaginationChange: setControlledPagination,
}: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([
    'select',
    'canonicalName',
    'investorTypes',
    'headquarters',
    'stages',
    'sectors',
    'checkSize',
    'website'
  ]);
  const [showVisibilityMenu, setShowVisibilityMenu] = useState(false);
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  
  // Pagination State: Default to 25 entries per page
  const [internalPagination, setInternalPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  });

  const pagination = controlledPagination || internalPagination;
  const setPagination = setControlledPagination || setInternalPagination;

  // Filter data if user toggles view only selected
  const displayData = useMemo(() => {
    if (showOnlySelected && selectedIds.length > 0) {
      return data.filter(item => selectedIds.includes(item.id));
    }
    return data;
  }, [data, showOnlySelected, selectedIds]);

  // Jump to page input state
  const [jumpPageInput, setJumpPageInput] = useState('');

  const columns = useMemo<ColumnDef<Investor>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => {
          const currentPageRows = table.getRowModel().rows;
          const isAllPageSelected = currentPageRows.length > 0 && currentPageRows.every(r => selectedIds.includes(r.original.id));
          const isSomePageSelected = currentPageRows.some(r => selectedIds.includes(r.original.id)) && !isAllPageSelected;

          return (
            <div className="flex items-center justify-center">
              <input
                type="checkbox"
                checked={isAllPageSelected}
                ref={(input) => {
                  if (input) input.indeterminate = isSomePageSelected;
                }}
                onChange={(e) => {
                  const check = e.target.checked;
                  currentPageRows.forEach(row => {
                    onSelectToggle(row.original.id, check);
                  });
                }}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                title={isAllPageSelected ? 'Deselect all on this page' : 'Select all on this page'}
              />
            </div>
          );
        },
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <input
              type="checkbox"
              checked={selectedIds.includes(row.original.id)}
              onChange={(e) => onSelectToggle(row.original.id, e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer w-4 h-4"
            />
          </div>
        ),
        size: 45,
        enableSorting: false,
        enableResizing: false,
      },
      {
        accessorKey: 'canonicalName',
        id: 'canonicalName',
        header: 'Firm Name',
        cell: EditableCell,
        size: 190,
      },
      {
        accessorKey: 'investorTypes',
        id: 'investorTypes',
        header: 'Types',
        cell: (props) => {
          const val = props.getValue() as string[];
          return <EditableCell {...props} getValue={() => (val ? val.join(', ') : '')} />;
        },
        size: 140,
      },
      {
        accessorKey: 'headquarters',
        id: 'headquarters',
        header: 'Headquarters',
        cell: EditableCell,
        size: 140,
      },
      {
        accessorKey: 'stages',
        id: 'stages',
        header: 'Stages',
        cell: (props) => {
          const val = props.getValue() as string[];
          return <EditableCell {...props} getValue={() => (val ? val.join(', ') : '')} />;
        },
        size: 150,
      },
      {
        accessorKey: 'sectors',
        id: 'sectors',
        header: 'Sectors',
        cell: (props) => {
          const val = props.getValue() as string[];
          return <EditableCell {...props} getValue={() => (val ? val.join(', ') : '')} />;
        },
        size: 150,
      },
      {
        id: 'checkSize',
        header: 'Check Size',
        accessorFn: row => `${row.initialCheckMin || ''}-${row.initialCheckMax || ''}`,
        cell: ({ row }) => (
          <div className="font-mono text-xs text-slate-700 whitespace-nowrap">
             {row.original.initialCheckMin ? `$${(row.original.initialCheckMin/1000000).toFixed(1)}M` : '?'} - 
             {row.original.initialCheckMax ? ` $${(row.original.initialCheckMax/1000000).toFixed(1)}M` : '?'}
          </div>
        ),
        size: 120,
      },
      {
        accessorKey: 'website',
        id: 'website',
        header: 'Website',
        cell: (props) => {
          const val = props.getValue() as string;
          return (
            <div className="flex items-center justify-between group/link min-w-0">
              <div className="truncate flex-1">
                <EditableCell {...props} />
              </div>
              {val && (
                <a 
                  href={val.startsWith('http') ? val : `https://${val}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="opacity-0 group-hover/link:opacity-100 p-0.5 text-indigo-600 hover:text-indigo-800 shrink-0 ml-1 transition-opacity"
                  title="Open website"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          );
        },
        size: 170,
      },
      {
        accessorKey: 'latestAnnouncement',
        id: 'latestAnnouncement',
        header: 'Announcement',
        cell: EditableCell,
        size: 240,
      },
      {
        accessorKey: 'addedAt',
        id: 'addedAt',
        header: 'Added Date & Time',
        cell: ({ row }) => {
          const val = row.original.addedAt || row.original.addedDateTime;
          if (!val) return <span className="text-slate-400 italic text-[11px]">—</span>;
          try {
            const formatted = new Date(val).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div className="text-[11px] text-slate-700 font-mono whitespace-nowrap" title={val}>
                {formatted}
              </div>
            );
          } catch {
            return <span className="text-[11px] text-slate-600">{val}</span>;
          }
        },
        size: 170,
      },
      {
        accessorKey: 'lastCleanedUp',
        id: 'lastCleanedUp',
        header: 'Last Cleaned Up',
        cell: ({ row }) => {
          const val = row.original.lastCleanedUp || row.original.lastAuditedAt;
          if (!val) return <span className="text-slate-400 italic text-[11px]">Pending</span>;
          try {
            const formatted = new Date(val).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 whitespace-nowrap" title={val}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                {formatted}
              </div>
            );
          } catch {
            return <span className="text-[11px] text-slate-600">{val}</span>;
          }
        },
        size: 175,
      },
      {
        accessorKey: 'lastAnnouncementResearch',
        id: 'lastAnnouncementResearch',
        header: 'Last Announcement Research',
        cell: ({ row }) => {
          const val = row.original.lastAnnouncementResearch;
          if (!val) return <span className="text-slate-400 italic text-[11px]">Not Researched</span>;
          try {
            const formatted = new Date(val).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 whitespace-nowrap" title={val}>
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                {formatted}
              </div>
            );
          } catch {
            return <span className="text-[11px] text-slate-600">{val}</span>;
          }
        },
        size: 195,
      }
    ],
    [selectedIds, onSelectToggle]
  );

  const table = useReactTable<Investor>({
    data: displayData,
    columns,
    state: {
      sorting,
      columnVisibility,
      columnOrder,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    columnResizeMode: 'onChange',
    meta: {
      updateData: async (id: string, columnId: string, value: string) => {
        // Handle array fields
        let finalValue: any = value;
        if (['investorTypes', 'stages', 'sectors'].includes(columnId)) {
          finalValue = value.split(',').map(s => s.trim()).filter(Boolean);
        }
        await onUpdateInvestor(id, columnId, finalValue);
      },
    },
  });

  const { rows } = table.getRowModel();
  const pageCount = table.getPageCount();
  const currentPageIndex = table.getState().pagination.pageIndex;
  const currentPageSize = table.getState().pagination.pageSize;

  // Calculate range displayed
  const totalEntries = displayData.length;
  const startEntry = totalEntries === 0 ? 0 : currentPageIndex * currentPageSize + 1;
  const endEntry = Math.min((currentPageIndex + 1) * currentPageSize, totalEntries);

  // Check if all rows on this page are selected
  const allCurrentPageSelected = rows.length > 0 && rows.every(r => selectedIds.includes(r.original.id));
  const isEverythingSelected = totalEntries > 0 && selectedIds.length === totalEntries;

  // Check which page has the first selected row (in active displayData)
  const firstSelectedIdx = useMemo(() => {
    if (selectedIds.length === 0) return -1;
    return displayData.findIndex(item => selectedIds.includes(item.id));
  }, [displayData, selectedIds]);

  const selectedPage = firstSelectedIdx !== -1 ? Math.floor(firstSelectedIdx / currentPageSize) : -1;
  const isSelectedOnCurrentPage = selectedPage !== -1 && selectedPage === currentPageIndex;

  // DND Handlers
  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {})
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active && over && active.id !== over.id) {
      setColumnOrder(columnOrder => {
        const oldIndex = columnOrder.indexOf(active.id as string);
        const newIndex = columnOrder.indexOf(over.id as string);
        return arrayMove(columnOrder, oldIndex, newIndex);
      });
    }
  };

  // Helper for visible page number buttons
  const getVisiblePages = (current: number, total: number) => {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i);
    }
    if (current <= 3) {
      return [0, 1, 2, 3, 4, -1, total - 1];
    }
    if (current >= total - 4) {
      return [0, -1, total - 5, total - 4, total - 3, total - 2, total - 1];
    }
    return [0, -1, current - 1, current, current + 1, -2, total - 1];
  };

  return (
    <div className="flex flex-col bg-white rounded-xl border border-slate-200 shadow-sm relative overflow-visible">
      
      {/* Top Toolbar: Pagination Controls & Column Customizer */}
      <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 rounded-t-xl relative">
        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-600 font-medium">
            Showing <span className="font-bold text-slate-900">{startEntry}</span>–<span className="font-bold text-slate-900">{endEntry}</span> of <span className="font-bold text-slate-900">{totalEntries}</span> funds
          </div>

          {/* Quick Page Size Selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 pl-2 border-l border-slate-300">
            <span>Show:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              {[25, 50, 100].map(size => (
                <button
                  key={size}
                  onClick={() => table.setPageSize(size)}
                  className={`px-2 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                    currentPageSize === size
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            <span className="text-slate-400">per page</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Jump to selected if on different page */}
          {selectedIds.length > 0 && selectedPage !== -1 && !isSelectedOnCurrentPage && (
            <button
              type="button"
              onClick={() => {
                table.setPageIndex(selectedPage);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
              title={`Jump to Page ${selectedPage + 1} to inspect selected entries`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Go to Selected ({selectedIds.length}) &bull; Page {selectedPage + 1}</span>
            </button>
          )}

          {/* Toggle view only selected */}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOnlySelected(!showOnlySelected)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border shadow-2xs ${
                showOnlySelected 
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' 
                  : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
              }`}
              title="Toggle viewing only your selected entries"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{showOnlySelected ? 'Show All Funds' : `View Selected (${selectedIds.length})`}</span>
            </button>
          )}

          {/* Quick Forward / Backward Arrow Navigation */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-700 px-2 min-w-[50px] text-center">
              {currentPageIndex + 1} / {pageCount || 1}
            </span>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setShowVisibilityMenu(!showVisibilityMenu)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-2xs transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5 text-slate-500" />
            Customize Columns
          </button>
          
          {showVisibilityMenu && (
            <div className="absolute top-12 right-3 z-50 w-56 bg-white border border-slate-200 rounded-xl shadow-xl p-2.5 animate-in fade-in">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2">TOGGLE COLUMNS</div>
              <div className="space-y-0.5">
                {table.getAllLeafColumns().map(column => {
                  if (column.id === 'select') return null;
                  return (
                    <label key={column.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={column.getIsVisible()}
                        onChange={column.getToggleVisibilityHandler()}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs text-slate-700 font-medium capitalize">{column.id}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Select All Across Pages Banner */}
      {allCurrentPageSelected && totalEntries > rows.length && (
        <div className="bg-indigo-50 border-b border-indigo-100 px-4 py-2 text-xs text-indigo-800 flex items-center justify-between">
          <div>
            {isEverythingSelected ? (
              <span>All <strong className="font-bold">{totalEntries}</strong> funds across all pages are currently selected.</span>
            ) : (
              <span>All <strong className="font-bold">{rows.length}</strong> funds on this page are selected.</span>
            )}
          </div>
          <div>
            {isEverythingSelected ? (
              <button
                onClick={() => onSelectAllToggle(false)}
                className="font-bold text-indigo-600 hover:underline"
              >
                Clear selection
              </button>
            ) : (
              <button
                onClick={() => onSelectAllToggle(true)}
                className="font-bold text-indigo-600 hover:underline"
              >
                Select all {totalEntries} funds across all pages
              </button>
            )}
          </div>
        </div>
      )}

      {/* Natural Paginated Table (No forced height or internal vertical scrollbar!) */}
      <div className="overflow-x-auto w-full">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          modifiers={[restrictToHorizontalAxis]}
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  <SortableContext
                    items={columnOrder}
                    strategy={horizontalListSortingStrategy}
                  >
                    {headerGroup.headers.map(header => (
                      <SortableHeader key={header.id} header={header} table={table} />
                    ))}
                  </SortableContext>
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-slate-400 italic">
                    No matching investor records found on this page.
                  </td>
                </tr>
              ) : (
                rows.map(row => {
                  const isSelected = selectedIds.includes(row.original.id);
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors group ${
                        isSelected ? 'bg-indigo-50/90 hover:bg-indigo-100/80 border-l-4 border-l-indigo-600 font-medium' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {row.getVisibleCells().map(cell => (
                        <td
                          key={cell.id}
                          className="px-3.5 py-2.5 border-r border-slate-100 last:border-r-0 truncate text-slate-700"
                          style={{ width: cell.column.getSize(), maxWidth: cell.column.getSize() }}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </DndContext>
      </div>

      {/* Bottom Pagination Footer */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50/90 rounded-b-xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Left: Summary and Selected Count */}
        <div className="flex items-center gap-2 text-slate-600">
          <span>
            Showing <strong className="font-bold text-slate-900">{startEntry}</strong> to <strong className="font-bold text-slate-900">{endEntry}</strong> of <strong className="font-bold text-slate-900">{totalEntries}</strong> entries
          </span>
          {selectedIds.length > 0 && (
            <span className="text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
              {selectedIds.length} selected
            </span>
          )}
        </div>

        {/* Center & Right: Pagination Arrows, Number Pills, and Page Size */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Rows Per Page Selector */}
          <div className="flex items-center gap-1.5 text-slate-600">
            <span className="text-slate-500 font-medium">Rows per page:</span>
            <select
              value={currentPageSize}
              onChange={e => {
                table.setPageSize(Number(e.target.value));
              }}
              className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-md px-2 py-1 focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          {/* Navigation Buttons: First, Prev, Pages, Next, Last */}
          <div className="flex items-center gap-1">
            {/* First Page */}
            <button
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="First page"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            {/* Previous Page */}
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {/* Numbered Page Pills */}
            <div className="flex items-center gap-1 mx-1">
              {getVisiblePages(currentPageIndex, pageCount).map((pIndex, idx) => {
                if (pIndex < 0) {
                  return (
                    <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400 select-none">
                      ...
                    </span>
                  );
                }
                const isCurrent = pIndex === currentPageIndex;
                return (
                  <button
                    key={pIndex}
                    onClick={() => table.setPageIndex(pIndex)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-bold text-xs transition-colors ${
                      isCurrent
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pIndex + 1}
                  </button>
                );
              })}
            </div>

            {/* Next Page */}
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Next page"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            {/* Last Page */}
            <button
              onClick={() => table.setPageIndex(pageCount - 1)}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Last page"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Jump to Page Input (if more than 3 pages) */}
          {pageCount > 3 && (
            <div className="flex items-center gap-1 text-slate-500 pl-2 border-l border-slate-300">
              <span>Go to:</span>
              <input
                type="number"
                min={1}
                max={pageCount}
                placeholder={`${currentPageIndex + 1}`}
                value={jumpPageInput}
                onChange={e => setJumpPageInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    const target = parseInt(jumpPageInput, 10);
                    if (!isNaN(target) && target >= 1 && target <= pageCount) {
                      table.setPageIndex(target - 1);
                      setJumpPageInput('');
                    }
                  }
                }}
                className="w-12 px-1.5 py-1 text-center bg-white border border-slate-300 rounded text-xs text-slate-800 font-bold focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
