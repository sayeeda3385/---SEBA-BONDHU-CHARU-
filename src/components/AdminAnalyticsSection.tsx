import { BarChart3, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { AdminAnalyticsData } from '../lib/types';

type TimeWindowDays = 7 | 14 | 30;

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

function DarkChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-[#061812] border border-[#235643] rounded-xl px-3 py-2 text-xs text-[#F1F7F4] shadow-lg space-y-1">
      <div className="font-semibold text-[#9CC0B1] font-mono-tabular">{label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="text-[#D6EAE1]" style={{ color: entry.color || '#D6EAE1' }}>
            {entry.name}
          </span>
          <span className="font-bold font-mono-tabular text-[#F1F7F4]">
            {entry.value ?? 0}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AdminAnalyticsSection() {
  const [data, setData] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [windowDays, setWindowDays] = useState<TimeWindowDays>(30);

  async function fetchAnalytics() {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminAnalytics();
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'অ্যানালিটিক্স ডেটা লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl animate-pulse" />
          <div className="h-80 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl animate-pulse" />
        </div>
        <div className="h-80 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-[#0D261D] border border-rose-500/40 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm text-rose-200 font-medium">{error}</p>
        <button
          type="button"
          onClick={fetchAnalytics}
          className="px-4 py-2 text-xs font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-xl inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>পুনরায় চেষ্টা করুন</span>
        </button>
      </div>
    );
  }

  if (!data) return null;

  const windowDaysBn: Record<TimeWindowDays, string> = { 7: '৭', 14: '১৪', 30: '৩০' };
  const slicedBookingTrends = data.bookingTrends.slice(-windowDays);
  const slicedUserGrowth = data.userGrowth.slice(-windowDays);
  const { summary, topCategories } = data;
  const hasAnyBookings = summary.totalBookings30d > 0;
  const hasAnyUsers = summary.totalUsers > 0;

  return (
    <div className="space-y-6">
      {/* Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#6EE7B7]" />
            <span>প্ল্যাটফর্ম অ্যানালিটিক্স ও ৩০ দিনের প্রবণতা</span>
          </h3>
          <p className="text-xs text-[#9CC0B1] mt-0.5">
            বুকিং কার্যক্রম, শীর্ষ সেবা ক্যাটাগরি এবং নিবন্ধিত ব্যবহারকারী বৃদ্ধির রিয়েল-টাইম বিশ্লেষণ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="সময়সীমা ফিল্টার"
            className="flex items-center gap-1 p-1 bg-[#081D16] border border-[#1E4A3A] rounded-xl text-xs font-semibold"
          >
            {([
              [7, '৭ দিন'],
              [14, '১৪ দিন'],
              [30, '৩০ দিন'],
            ] as const).map(([days, label]) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                  windowDays === days
                    ? 'bg-[#9A3D12] text-white'
                    : 'text-[#9CC0B1] hover:text-[#F1F7F4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            disabled={loading}
            aria-label="রিপোর্ট রিফ্রেশ করুন"
            className="px-3 py-2 text-xs font-semibold bg-[#0D261D] hover:bg-[#133A2C] text-[#D6EAE1] border border-[#235643] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cells */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4">
          <div className="text-xs text-[#9CC0B1]">গত ৩০ দিনে বুকিং</div>
          <div className="text-2xl font-extrabold text-[#F1F7F4] mt-1 font-mono-tabular">
            {summary.totalBookings30d}
          </div>
          <div className="text-[11px] text-[#6EE7B7] mt-1 font-mono-tabular">
            সম্পন্ন: {summary.completedBookings30d} ({summary.completionRatePct}%)
          </div>
        </div>

        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4">
          <div className="text-xs text-[#9CC0B1]">নতুন নিবন্ধিত ইউজার (৩০ দিন)</div>
          <div className="text-2xl font-extrabold text-[#F1F7F4] mt-1 font-mono-tabular">
            +{summary.newUsers30d}
          </div>
          <div className="text-[11px] text-[#9CC0B1] mt-1 font-mono-tabular">
            মোট নিবন্ধিত: {summary.totalUsers} জন
          </div>
        </div>

        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4">
          <div className="text-xs text-[#9CC0B1]">শীর্ষ সেবা ক্যাটাগরি</div>
          <div className="text-base font-bold text-[#F1F7F4] mt-1.5 truncate">
            {summary.topCategoryNameBn || 'তথ্য নেই'}
          </div>
          <div className="text-[11px] text-[#9CC0B1] mt-1 font-mono-tabular">
            সক্রিয় ক্যাটাগরি: {summary.activeCategoriesCount}টি
          </div>
        </div>

        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4">
          <div className="text-xs text-[#9CC0B1]">কোটেশন মূল্যমান (৩০ দিন)</div>
          <div className="text-2xl font-extrabold text-amber-300 mt-1 font-mono-tabular">
            ৳{summary.totalRevenueEstimate30d.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#9CC0B1] mt-1">বাতিল বাদে অনুমোদিত ও চলমান</div>
        </div>
      </div>

      {/* Primary Charts Grid: Booking Trends & User Growth */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Booking Trends */}
        <section
          aria-label="বুকিং প্রবণতা চার্ট"
          className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#F1F7F4] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#5EEAD4]" />
                <span>বুকিং প্রবণতা (গত {windowDaysBn[windowDays]} দিন)</span>
              </h4>
              <p className="text-[11px] text-[#9CC0B1] mt-0.5">
                দৈনিক মোট বুকিং অনুরোধ বনাম সম্পন্ন হওয়া কাজ
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[#6EE7B7]">
              মোট {summary.totalBookings30d}টি
            </span>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={slicedBookingTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="bookingTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5EEAD4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#5EEAD4" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="bookingDoneGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#183F30" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#8BB3A3"
                  tick={{ fill: '#8BB3A3', fontSize: 11 }}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#8BB3A3"
                  tick={{ fill: '#8BB3A3', fontSize: 11 }}
                />
                <Tooltip content={<DarkChartTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', color: '#C7DFD4' }}
                />
                <Area
                  type="monotone"
                  dataKey="totalBookings"
                  name="মোট বুকিং"
                  stroke="#5EEAD4"
                  strokeWidth={3}
                  fill="url(#bookingTotalGrad)"
                  isAnimationActive={false}
                  activeDot={{ r: 5 }}
                />
                <Area
                  type="monotone"
                  dataKey="completedBookings"
                  name="সম্পন্ন কাজ"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  fill="url(#bookingDoneGrad)"
                  isAnimationActive={false}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {!hasAnyBookings && (
            <p className="text-xs text-[#8BB3A3] text-center">
              এখনো কোনো বুকিং তৈরি হয়নি — নতুন বুকিং যুক্ত হলে দৈনিক ট্রেন্ড এখানে দেখা যাবে।
            </p>
          )}
        </section>

        {/* Chart 2: Registered User Growth */}
        <section
          aria-label="ব্যবহারকারী বৃদ্ধি চার্ট"
          className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#F1F7F4] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6EE7B7]" />
                <span>নিবন্ধিত ব্যবহারকারী বৃদ্ধি (গত {windowDaysBn[windowDays]} দিন)</span>
              </h4>
              <p className="text-[11px] text-[#9CC0B1] mt-0.5">
                মোট ক্রমবর্ধমান ইউজার এবং দৈনিক নতুন নিবন্ধন
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-amber-300">
              +{summary.newUsers30d} নতুন
            </span>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={slicedUserGrowth} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#183F30" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#8BB3A3"
                  tick={{ fill: '#8BB3A3', fontSize: 11 }}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#8BB3A3"
                  tick={{ fill: '#8BB3A3', fontSize: 11 }}
                />
                <Tooltip content={<DarkChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#C7DFD4' }} />
                <Line
                  type="monotone"
                  dataKey="cumulativeUsers"
                  name="মোট নিবন্ধিত ইউজার"
                  stroke="#6EE7B7"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="newUsers"
                  name="দৈনিক নতুন নিবন্ধন"
                  stroke="#FBBF24"
                  strokeWidth={2}
                  dot={{ r: 2, fill: '#FBBF24' }}
                  isAnimationActive={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {!hasAnyUsers && (
            <p className="text-xs text-[#8BB3A3] text-center">
              এখনো কোনো ব্যবহারকারী নিবন্ধিত হয়নি।
            </p>
          )}
        </section>
      </div>

      {/* Chart 3: Top-Performing Service Categories */}
      <section
        aria-label="শীর্ষ সেবা ক্যাটাগরি চার্ট"
        className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-[#F1F7F4]">
              শীর্ষ পারফর্মিং সেবা ক্যাটাগরি (Top Service Categories)
            </h4>
            <p className="text-[11px] text-[#9CC0B1] mt-0.5">
              বুকিং সংখ্যা ও নিবন্ধিত কর্মী/দোকান অনুযায়ী শীর্ষ ক্যাটাগরিসমূহ
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[#9CC0B1]">
            প্রদর্শিত: {topCategories.length}টি ক্যাটাগরি
          </span>
        </div>

        {topCategories.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#8BB3A3] border border-dashed border-[#1E4A3A] rounded-xl">
            কোনো ক্যাটাগরিতে এখনো প্রোভাইডার বা বুকিং কার্যক্রম রেকর্ড হয়নি। প্রোভাইডার ও বুকিং যুক্ত হলে র‍্যাংকিং চার্ট এখানে প্রদর্শিত হবে।
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-3 h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={topCategories}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#183F30" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="#8BB3A3"
                    tick={{ fill: '#8BB3A3', fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="nameBn"
                    width={150}
                    stroke="#8BB3A3"
                    tick={{ fill: '#E6F2EC', fontSize: 11 }}
                  />
                  <Tooltip content={<DarkChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#C7DFD4' }} />
                  <Bar
                    dataKey="bookingsCount"
                    name="বুকিং সংখ্যা"
                    fill="#E07A48"
                    radius={[0, 6, 6, 0]}
                    barSize={14}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="providersCount"
                    name="কর্মী / দোকান"
                    fill="#5EEAD4"
                    radius={[0, 6, 6, 0]}
                    barSize={14}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-2 overflow-x-auto border border-[#1A4234] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1]">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">ক্যাটাগরি</th>
                    <th className="px-3 py-2.5 font-semibold text-right">বুকিং</th>
                    <th className="px-3 py-2.5 font-semibold text-right">কর্মী</th>
                    <th className="px-3 py-2.5 font-semibold text-right">সম্পন্ন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A4234]">
                  {topCategories.map((cat) => (
                    <tr key={cat.categoryId} className="hover:bg-[#113327]">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#F1F7F4] truncate max-w-[140px]">
                          {cat.nameBn}
                        </div>
                        <div className="text-[10px] text-[#8BB3A3] truncate max-w-[140px]">
                          {cat.nameEn}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-bold text-amber-300">
                        {cat.bookingsCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-[#6EE7B7]">
                        {cat.providersCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-[#D6EAE1]">
                        {cat.completedJobs}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
