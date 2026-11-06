import {
  Area, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart,
} from "recharts";

// The dashboard's charts, in a file of their own: the chart library is a large
// download and this is the page everyone lands on, so the page loads these
// separately and shows the rest of itself first.

const tooltipStyle = { background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 };
const axisTick = { fontSize: 11, fill: "var(--color-muted-foreground)" };

export function RevenueChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer>
      <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} />
        <YAxis yAxisId="left" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(val) => `₹${val}`} />
        <YAxis yAxisId="right" orientation="right" tick={axisTick} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-accent)", opacity: 0.4 }} />
        <Area yAxisId="left" type="monotone" name="Revenue" dataKey="revenue" stroke="var(--color-chart-1)" fill="url(#g1)" strokeWidth={2} />
        <Bar yAxisId="right" name="Bookings" dataKey="bookings" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} barSize={20} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ServiceMixChart({ data, colors }: { data: any[]; colors: string[] }) {
  return (
    <ResponsiveContainer>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={75} paddingAngle={2}>
          {data.map((_: any, i: number) => <Cell key={i} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function CityChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-accent)", opacity: 0.4 }} />
        <Bar dataKey="bookings" name="Bookings" fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
