import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Avatar, Badge, ConfirmModal, EmptyState, Header, Pagination, Pressable, SearchBar, SkeletonList } from '@/components/ui';
import { useUsers, useUpdateUserStatusMutation } from '@/features/users/hooks/useUsers';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import type { AdminUserItem } from '@/types/users';
import { formatApiErrorDetail, formatDate } from '@/utils/errors';

const LIMIT = 15;

const ACTIVE_FILTERS: { value: '' | 'true' | 'false'; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

export default function CustomersScreen() {
  const { colors } = useTheme();
  const { contentMaxWidth } = useResponsive();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');
  const [confirmUser, setConfirmUser] = useState<AdminUserItem | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useUsers({
    search: debouncedSearch || undefined,
    page,
    limit: LIMIT,
    // Filtered server-side now, not client-side after fetch - previously
    // this screen fetched the unfiltered /admin/users page and dropped
    // non-customer rows locally, which made the displayed list shorter than
    // data.total (a page could render fewer than LIMIT rows, or even come
    // back empty, despite more matching customers existing on later pages).
    role: 'user',
    is_active: activeFilter === '' ? undefined : activeFilter === 'true',
  });
  const statusMutation = useUpdateUserStatusMutation();

  const users = useMemo(() => data?.users ?? data?.items ?? [], [data]);

  const totalPages = Math.max(1, Math.ceil((data?.total ?? users.length) / LIMIT));

  const handleConfirmStatus = () => {
    if (!confirmUser) return;
    const action = confirmUser.is_active ? 'deactivate' : 'activate';
    statusMutation.mutate(
      { userId: confirmUser.id, payload: { action } },
      {
        onSuccess: () => {
          setConfirmUser(null);
          refetch();
        },
      },
    );
  };

  const renderItem = ({ item }: { item: AdminUserItem }) => (
    <Pressable
      onPress={() => router.push(`/(drawer)/customers/${item.id}`)}
      onLongPress={() => setConfirmUser(item)}
      className="rounded-3xl p-4 mb-3 border flex-row items-center"
      style={{ backgroundColor: colors.card, borderColor: colors.border }}
    >
      <Avatar name={item.full_name ?? item.email} size={48} />
      <View className="ml-3 flex-1">
        <Text className="font-bold" numberOfLines={1} style={{ color: colors.text }}>
          {item.full_name ?? 'Customer'}
        </Text>
        <Text className="text-sm mt-0.5" numberOfLines={1} style={{ color: colors.textSecondary }}>
          {item.email ?? item.mobile}
        </Text>
        <Text className="text-xs mt-1" numberOfLines={1} style={{ color: colors.textMuted }}>
          {item.signup_city || item.signup_state
            ? `${[item.signup_city, item.signup_state].filter(Boolean).join(', ')} · `
            : ''}
          Joined {formatDate(item.created_at)}
        </Text>
      </View>
      <Badge
        label={item.is_active ? 'Active' : 'Inactive'}
        backgroundColor={item.is_active ? '#dcfce7' : '#fee2e2'}
        color={item.is_active ? '#16a34a' : '#dc2626'}
      />
    </Pressable>
  );

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <Header title="Customers" subtitle={`${data?.total ?? users.length} customers`} showBack />
      <View className="px-5 flex-1 w-full self-center" style={{ maxWidth: contentMaxWidth }}>
        <SearchBar
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            setPage(1);
          }}
          placeholder="Search customers..."
        />
        <View className="flex-row gap-2 mb-3">
          {ACTIVE_FILTERS.map((f) => (
            <Pressable
              key={f.value}
              onPress={() => {
                setActiveFilter(f.value);
                setPage(1);
              }}
              className="px-3.5 py-1.5 rounded-full border"
              style={{
                backgroundColor: activeFilter === f.value ? colors.primary : colors.surface,
                borderColor: activeFilter === f.value ? colors.primary : colors.border,
              }}
            >
              <Text
                className="text-xs font-semibold"
                style={{ color: activeFilter === f.value ? '#fff' : colors.text }}
              >
                {f.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {isLoading ? (
          <SkeletonList count={5} />
        ) : isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Failed to load customers"
            description={formatApiErrorDetail(error)}
            actionLabel="Retry"
            onAction={refetch}
          />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => { void refetch(); }}
                tintColor={colors.primary}
              />
            }
            ListEmptyComponent={
              <EmptyState icon="people-outline" title="No customers found" />
            }
            ListFooterComponent={
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            }
          />
        )}
      </View>

      <ConfirmModal
        visible={!!confirmUser}
        title={confirmUser?.is_active ? 'Deactivate User' : 'Activate User'}
        message={`Are you sure you want to ${confirmUser?.is_active ? 'deactivate' : 'activate'} ${confirmUser?.full_name ?? confirmUser?.email ?? 'this user'}?`}
        confirmLabel={confirmUser?.is_active ? 'Deactivate' : 'Activate'}
        loading={statusMutation.isPending}
        onConfirm={handleConfirmStatus}
        onCancel={() => setConfirmUser(null)}
      />
    </View>
  );
}
