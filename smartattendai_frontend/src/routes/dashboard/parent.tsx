import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import { DashboardLayout } from "@/components/DashboardLayout";
import { api } from "@/lib/api";
import type {
  ParentDashboardEntry,
  ApiAttendance,
  ApiNotification,
  ApiMapping,
  ApiStudent,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  UserCheck,
  UserX,
  Clock,
  Bot,
  BellRing,
  Link2,
  Loader2,
  Users,
  AlertTriangle,
  MessageSquare,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

export const Route = createFileRoute("/dashboard/parent")({
  component: ParentDashboard,
});

function ParentDashboard() {
  return (
    <AuthGuard>
      <DashboardLayout>
        <ParentContent />
      </DashboardLayout>
    </AuthGuard>
  );
}

function ParentContent() {
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<ParentDashboardEntry[]>([]);
  const [children, setChildren] = useState<{ student: ApiStudent; mapping: ApiMapping }[]>([]);
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [selectedChild, setSelectedChild] = useState<number | null>(null);
  const [childAttendance, setChildAttendance] = useState<ApiAttendance[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Telegram linking
  const [chatId, setChatId] = useState("");
  const [linkingStudent, setLinkingStudent] = useState<number | null>(null);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, childRes, notifRes] = await Promise.all([
        api.parents.dashboard(),
        api.parents.children(),
        api.parents.notifications(),
      ]);
      setDashboard(dashRes.dashboard);
      setChildren(childRes.children);
      setNotifications(notifRes.notifications);
      if (dashRes.dashboard.length > 0) {
        setSelectedChild(dashRes.dashboard[0].student.id);
      }
    } catch {
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedChild && tab === "attendance") {
      loadChildAttendance(selectedChild);
    }
  }, [selectedChild, tab]);

  const loadChildAttendance = async (studentId: number) => {
    setLoadingAttendance(true);
    try {
      const res = await api.parents.childAttendance(studentId);
      setChildAttendance(res.attendances);
    } catch {
      toast.error("Failed to load attendance");
    } finally {
      setLoadingAttendance(false);
    }
  };

  const handleLinkTelegram = async () => {
    if (!linkingStudent || !chatId) {
      toast.error("Please select a child and enter your Telegram Chat ID");
      return;
    }
    setLinking(true);
    try {
      await api.parents.linkTelegram(linkingStudent, chatId);
      toast.success("Telegram linked successfully! You'll now receive alerts.");
      setChatId("");
      setLinkingStudent(null);
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to link Telegram");
    } finally {
      setLinking(false);
    }
  };

  const DONUT_COLORS = ["#22c55e", "#ef4444", "#eab308"];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          My Children
        </h1>
        <p className="mt-1 text-muted-foreground">
          View attendance, receive alerts, and manage Telegram notifications.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="overview" className="gap-2">
            <Users className="h-4 w-4" /> Overview
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-2">
            <CheckCircle2 className="h-4 w-4" /> Attendance
          </TabsTrigger>
          <TabsTrigger value="telegram" className="gap-2">
            <Bot className="h-4 w-4" /> Telegram
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <BellRing className="h-4 w-4" /> Notifications
          </TabsTrigger>
        </TabsList>

        {/* ── OVERVIEW TAB ── */}
        <TabsContent value="overview" className="space-y-6">
          {dashboard.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-16 text-center">
              <Users className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <p className="mt-4 font-display text-lg font-semibold text-muted-foreground">
                No children linked
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Please contact your school admin to link your account to your child's record.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {dashboard.map((entry) => {
                const { student, recent_stats, today_attendance, alert_status } = entry;
                const donutData = [
                  { name: "Present", value: recent_stats.present_days },
                  { name: "Absent", value: recent_stats.total_days - recent_stats.present_days },
                ];
                return (
                  <div
                    key={student.id}
                    className={`rounded-2xl border bg-card p-6 shadow-soft transition hover:shadow-elegant ${
                      alert_status === "critical" ? "border-destructive/40" : "border-border"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-display text-lg font-semibold">
                          {student.first_name} {student.last_name}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Grade {student.grade} · Section {student.section} · Roll {student.roll_number}
                        </p>
                      </div>
                      {alert_status === "critical" && (
                        <Badge variant="destructive" className="text-[10px] gap-1">
                          <AlertTriangle className="h-3 w-3" /> At Risk
                        </Badge>
                      )}
                    </div>

                    {/* Donut */}
                    <div className="mt-4 flex items-center gap-4">
                      <div className="w-24 h-24">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              cx="50%"
                              cy="50%"
                              innerRadius={28}
                              outerRadius={40}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              <Cell fill={DONUT_COLORS[0]} />
                              <Cell fill={DONUT_COLORS[1]} />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-1">
                        <p className="font-display text-2xl font-semibold">
                          {recent_stats.attendance_percentage}%
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {recent_stats.present_days}/{recent_stats.total_days} days present
                        </p>
                      </div>
                    </div>

                    {/* Today */}
                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2">
                      <span className="text-xs font-medium text-muted-foreground">Today:</span>
                      {today_attendance ? (
                        <Badge
                          className={`text-[10px] ${
                            today_attendance.status === "present"
                              ? "bg-success/15 text-success border-success/30"
                              : today_attendance.status === "absent"
                              ? "bg-destructive/15 text-destructive border-destructive/30"
                              : "bg-warning/15 text-warning border-warning/30"
                          }`}
                        >
                          {today_attendance.status === "present" && <UserCheck className="h-3 w-3 mr-1" />}
                          {today_attendance.status === "absent" && <UserX className="h-3 w-3 mr-1" />}
                          {today_attendance.status === "late" && <Clock className="h-3 w-3 mr-1" />}
                          {today_attendance.status.charAt(0).toUpperCase() + today_attendance.status.slice(1)}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not marked yet</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── ATTENDANCE TAB ── */}
        <TabsContent value="attendance" className="space-y-6">
          {children.length > 1 && (
            <div className="flex gap-2">
              {children.map((c) => (
                <Button
                  key={c.student.id}
                  variant={selectedChild === c.student.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedChild(c.student.id)}
                  className={selectedChild === c.student.id ? "bg-gradient-primary" : ""}
                >
                  {c.student.first_name}
                </Button>
              ))}
            </div>
          )}

          {loadingAttendance ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </div>
          ) : childAttendance.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
              <p className="text-muted-foreground">No attendance records found.</p>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-card shadow-soft overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {childAttendance.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.date}</TableCell>
                      <TableCell className="text-muted-foreground">{a.subject || "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{a.period || "—"}</TableCell>
                      <TableCell className="text-center">
                        <Badge
                          className={`text-[10px] ${
                            a.status === "present"
                              ? "bg-success/15 text-success border-success/30"
                              : a.status === "absent"
                              ? "bg-destructive/15 text-destructive border-destructive/30"
                              : "bg-warning/15 text-warning border-warning/30"
                          }`}
                        >
                          {a.status === "present" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                          {a.status === "absent" && <XCircle className="h-3 w-3 mr-1" />}
                          {a.status === "late" && <Clock className="h-3 w-3 mr-1" />}
                          {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{a.notes || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ── TELEGRAM TAB ── */}
        <TabsContent value="telegram" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Link Telegram */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
                  <Bot className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold">Link Telegram</h3>
                  <p className="text-xs text-muted-foreground">
                    Connect your Telegram to receive instant alerts
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Select Child</Label>
                  <div className="flex flex-wrap gap-2">
                    {children.map((c) => (
                      <Button
                        key={c.student.id}
                        variant={linkingStudent === c.student.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setLinkingStudent(c.student.id)}
                        className={linkingStudent === c.student.id ? "bg-gradient-primary" : ""}
                      >
                        {c.student.first_name} {c.student.last_name}
                        {c.mapping.telegram_chat_id && (
                          <CheckCircle2 className="ml-1.5 h-3 w-3 text-success" />
                        )}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="chat-id">Telegram Chat ID</Label>
                  <Input
                    id="chat-id"
                    placeholder="e.g. 123456789"
                    value={chatId}
                    onChange={(e) => setChatId(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Message <code className="bg-secondary px-1 rounded">@userinfobot</code> on Telegram to get your Chat ID.
                  </p>
                </div>
                <Button
                  onClick={handleLinkTelegram}
                  disabled={linking || !linkingStudent || !chatId}
                  className="w-full bg-gradient-primary shadow-elegant gap-2"
                >
                  {linking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                  {linking ? "Linking…" : "Link Telegram"}
                </Button>
              </div>
            </div>

            {/* Status */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <h3 className="font-display text-lg font-semibold mb-4">Connection Status</h3>
              <div className="space-y-3">
                {children.map((c) => (
                  <div
                    key={c.student.id}
                    className="flex items-center justify-between rounded-xl border border-border p-4"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {c.student.first_name} {c.student.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {c.mapping.relationship} · {c.mapping.is_primary ? "Primary" : "Secondary"}
                      </p>
                    </div>
                    {c.mapping.telegram_chat_id ? (
                      <Badge className="bg-success/15 text-success border-success/30 text-[10px] gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Connected
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] gap-1 text-muted-foreground">
                        <XCircle className="h-3 w-3" /> Not linked
                      </Badge>
                    )}
                  </div>
                ))}
                {children.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No children linked to your account.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* How it works */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h3 className="font-display text-lg font-semibold mb-4">How Telegram Alerts Work</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  step: "1",
                  title: "Link Your Account",
                  desc: "Enter your Telegram Chat ID and link it to your child.",
                },
                {
                  step: "2",
                  title: "Automatic Monitoring",
                  desc: "When attendance drops below 75%, the system triggers an alert.",
                },
                {
                  step: "3",
                  title: "Instant Notification",
                  desc: "You receive a Telegram message with details and action steps.",
                },
              ].map((s) => (
                <div key={s.step} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground text-sm font-semibold">
                    {s.step}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{s.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── NOTIFICATIONS TAB ── */}
        <TabsContent value="notifications" className="space-y-6">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-16 text-center">
              <BellRing className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <p className="mt-4 font-display text-lg font-semibold text-muted-foreground">
                No notifications yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Notifications will appear here when the system sends you Telegram alerts.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-5 shadow-soft ${
                    n.message_type === "alert"
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          n.message_type === "alert"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-primary-soft text-primary"
                        }`}
                      >
                        {n.message_type === "alert" ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : (
                          <MessageSquare className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm whitespace-pre-wrap">{n.message}</p>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                          {new Date(n.sent_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-[10px] shrink-0 ${
                        n.status === "sent"
                          ? "text-success border-success/30"
                          : n.status === "failed"
                          ? "text-destructive border-destructive/30"
                          : ""
                      }`}
                    >
                      {n.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
