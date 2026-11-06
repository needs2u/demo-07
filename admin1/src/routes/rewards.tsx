import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
import { FormSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { Save, Plus, Trash2, CheckCircle, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { MembershipTiersSettings } from "@/components/admin/MembershipTiersSettings";

export const Route = createFileRoute("/rewards")({
  head: () => ({ meta: [{ title: "Rewards — needs2u Admin" }] }),
  component: RewardsPage,
});

function RewardsPage() {
  const [rewards, setRewards] = useState({
    earnPercent: 5,
    coinsValue: 1,
    maxBurn: 100
  });
  const [loading, setLoading] = useState(true);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  
  const [newMilestone, setNewMilestone] = useState({
    title: "",
    description: "",
    conditionType: "BOOKING_COUNT",
    conditionValue: "2",
    rewardCoins: "100",
    isActive: true,
    targetCategoryId: undefined as string | undefined,
    targetSubcategoryId: undefined as string | undefined
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [settingsData, milestonesData, catsData, subcatsData] = await Promise.all([
        api.getSettings(),
        api.getMilestones(),
        api.getCategories(),
        api.getAllSubcategories()
      ]);

      const mapped: Record<string, string> = {};
      settingsData.forEach((s: any) => mapped[s.key] = s.value);
      
      if (mapped.REWARD_EARN_PERCENTAGE) {
        setRewards(prev => ({ ...prev, earnPercent: Number(mapped.REWARD_EARN_PERCENTAGE) }));
      }
      if (mapped.REWARD_COIN_VALUE_INR) {
        setRewards(prev => ({ ...prev, coinsValue: Number(mapped.REWARD_COIN_VALUE_INR) }));
      }
      if (mapped.REWARD_MAX_BURN_LIMIT) {
        setRewards(prev => ({ ...prev, maxBurn: Number(mapped.REWARD_MAX_BURN_LIMIT) }));
      }

      setMilestones(milestonesData);
      // Filter down to the 7 primary main categories of Needs2u
      const MAIN_CATEGORY_IDS = [
        'house-workers',
        'skilled-professionals',
        'daily-workers',
        'apartment-community',
        'rentals',
        'delivery-logistics',
        'b2b'
      ];
      
      const filteredCats = catsData.filter((c: any) => {
        const id = (c.id || '').toLowerCase();
        return MAIN_CATEGORY_IDS.includes(id) || !id.startsWith('b2b-');
      });

      setCategories(filteredCats);
      setSubcategories(subcatsData);
    } catch (e) {
      toast.error("Failed to load rewards data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveSettings = async () => {
    try {
      await api.updateSettings([
        { key: "REWARD_EARN_PERCENTAGE", value: rewards.earnPercent.toString() },
        { key: "REWARD_COIN_VALUE_INR", value: rewards.coinsValue.toString() },
        { key: "REWARD_MAX_BURN_LIMIT", value: rewards.maxBurn.toString() }
      ]);
      toast.success(`Rewards settings saved successfully!`);
    } catch (error) {
      toast.error(`Error saving Rewards settings`);
    }
  };

  const handleCreateMilestone = async () => {
    try {
      if (!newMilestone.title || !newMilestone.conditionValue || !newMilestone.rewardCoins) {
        return toast.error("Please fill all required fields");
      }
      
      if (newMilestone.conditionType === "CATEGORY_BOOKINGS" && !newMilestone.targetCategoryId) {
        return toast.error("Please select a category option");
      }
      if (newMilestone.conditionType === "SERVICE_BOOKINGS" && !newMilestone.targetSubcategoryId) {
        return toast.error("Please select a service");
      }

      await api.createMilestone(newMilestone);
      toast.success("Milestone created successfully");
      setIsMilestoneModalOpen(false);
      setNewMilestone({ title: "", description: "", conditionType: "BOOKING_COUNT", conditionValue: "2", rewardCoins: "100", isActive: true, targetCategoryId: undefined, targetSubcategoryId: undefined });
      loadData();
    } catch (e) {
      toast.error("Failed to create milestone");
    }
  };

  const toggleMilestoneStatus = async (id: string, currentStatus: boolean) => {
    try {
      const milestone = milestones.find(m => m.id === id);
      if (!milestone) return;
      await api.updateMilestone(id, { ...milestone, isActive: !currentStatus });
      toast.success("Milestone updated");
      loadData();
    } catch (e) {
      toast.error("Failed to update milestone");
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    if (!confirm("Are you sure you want to delete this milestone?")) return;
    try {
      await api.deleteMilestone(id);
      toast.success("Milestone deleted");
      loadData();
    } catch (e) {
      toast.error("Failed to delete milestone");
    }
  };

  const formatCondition = (milestone: any) => {
    const val = milestone.conditionValue;
    if (milestone.conditionType === 'BOOKING_COUNT') return `Complete ${val} Bookings`;
    if (milestone.conditionType === 'TOTAL_SPEND') return `Spend ₹${val} Total`;
    if (milestone.conditionType === 'CATEGORY_BOOKINGS') {
      if (milestone.targetCategoryId === '__all__') {
        return `Complete ${val} Bookings across All Categories (excluding N2U)`;
      }
      const cat = categories.find((c: any) => c.id === milestone.targetCategoryId);
      return `Complete ${val} Bookings in Category: ${cat?.title || 'Unknown'}`;
    }
    if (milestone.conditionType === 'SERVICE_BOOKINGS') {
      const sub = subcategories.find((s: any) => s.id === milestone.targetSubcategoryId);
      return `Complete ${val} Bookings for Service: ${sub?.name || 'Unknown'}`;
    }
    return `Condition: ${milestone.conditionType} - ${val}`;
  };

  return (
    <RequirePermission permission="page.rewards">
    <AdminShell>
      <PageHeader
        title="Rewards & Milestones"
        description="Configure how users earn reward coins through standard bookings and milestone achievements."
      />

      <div className="p-6 space-y-8">
        {loading ? (
          <FormSkeleton label="Loading reward settings" />
        ) : (
          <>
            {/* Global Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Global Reward Settings</CardTitle>
                <CardDescription>Set the rules for coin earning and burning across all bookings.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <Label className="text-base">Per-Booking Earn Percentage</Label>
                    <span className="font-mono font-bold text-primary text-lg">{rewards.earnPercent}%</span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">Percentage of the final booking amount awarded as reward coins upon job completion.</p>
                  <Slider value={[rewards.earnPercent]} min={0} max={20} step={1} onValueChange={([v]) => setRewards({ ...rewards, earnPercent: v })} />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-border">
                  <div className="space-y-2">
                    <Label className="text-base">Coin Value (₹)</Label>
                    <p className="text-sm text-muted-foreground mb-2">The monetary value of 1 Reward Coin in Indian Rupees.</p>
                    <Input type="number" className="text-lg font-mono" value={rewards.coinsValue} onChange={(e) => setRewards({ ...rewards, coinsValue: Number(e.target.value) })} />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-base">Max Burn Limit (₹)</Label>
                    <p className="text-sm text-muted-foreground mb-2">Maximum coin discount value a user can apply per booking.</p>
                    <Input type="number" className="text-lg font-mono" value={rewards.maxBurn} onChange={(e) => setRewards({ ...rewards, maxBurn: Number(e.target.value) })} />
                  </div>
                </div>
                
                <div className="pt-4 flex justify-end">
                  <Button onClick={saveSettings}><Save className="h-4 w-4 mr-2" /> Save Global Settings</Button>
                </div>
              </CardContent>
            </Card>

            {/* Membership tiers (Standard, Silver, Gold, Platinum…) */}
            <MembershipTiersSettings />

            {/* Milestones */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Achievement Milestones</CardTitle>
                  <CardDescription>Reward users with lump-sum coins when they hit specific targets.</CardDescription>
                </div>
                <Button onClick={() => setIsMilestoneModalOpen(true)}><Plus className="h-4 w-4 mr-2" /> Add Milestone</Button>
              </CardHeader>
              <CardContent>
                {milestones.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground border rounded-lg bg-muted/20">
                    No milestones configured. Click "Add Milestone" to create one.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {milestones.map((milestone) => (
                      <div key={milestone.id} className="flex items-center justify-between p-4 border rounded-lg bg-card hover:bg-muted/30 transition-colors">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold">{milestone.title}</h4>
                            <span className={`px-2 py-0.5 text-xs rounded-full ${milestone.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                              {milestone.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{milestone.description}</p>
                          <div className="text-xs font-mono text-primary mt-2">
                            {formatCondition(milestone)}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-sm text-muted-foreground">Reward</div>
                            <div className="font-bold text-amber-500">+{milestone.rewardCoins} Coins</div>
                          </div>
                          <div className="flex items-center gap-2 ml-4">
                            <Button variant="outline" size="sm" onClick={() => toggleMilestoneStatus(milestone.id, milestone.isActive)}>
                              {milestone.isActive ? <XCircle className="h-4 w-4 text-red-500" /> : <CheckCircle className="h-4 w-4 text-green-500" />}
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => handleDeleteMilestone(milestone.id)}>
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <Dialog open={isMilestoneModalOpen} onOpenChange={setIsMilestoneModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Milestone</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Milestone Title</Label>
              <Input placeholder="e.g. First 2 Bookings" value={newMilestone.title} onChange={e => setNewMilestone({...newMilestone, title: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="e.g. Complete your first two bookings to earn this reward" value={newMilestone.description} onChange={e => setNewMilestone({...newMilestone, description: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Condition Type</Label>
                <Select value={newMilestone.conditionType} onValueChange={v => setNewMilestone({...newMilestone, conditionType: v, targetCategoryId: undefined, targetSubcategoryId: undefined})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BOOKING_COUNT">Total Bookings Count</SelectItem>
                    <SelectItem value="TOTAL_SPEND">Total Spend (₹)</SelectItem>
                    <SelectItem value="CATEGORY_BOOKINGS">Category Bookings</SelectItem>
                    <SelectItem value="SERVICE_BOOKINGS">Specific Service Booking</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Target Condition Value</Label>
                <Input type="number" placeholder="e.g. 2" value={newMilestone.conditionValue} onChange={e => setNewMilestone({...newMilestone, conditionValue: e.target.value})} />
              </div>
            </div>

            {newMilestone.conditionType === 'CATEGORY_BOOKINGS' && (
              <div className="space-y-2">
                <Label>Select Category (excluding N2U)</Label>
                <Select value={newMilestone.targetCategoryId || ""} onValueChange={v => setNewMilestone({...newMilestone, targetCategoryId: v})}>
                  <SelectTrigger><SelectValue placeholder="Select a Category..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Categories (excluding N2U)</SelectItem>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {newMilestone.conditionType === 'SERVICE_BOOKINGS' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Filter by Category (excluding N2U)</Label>
                  <Select value={newMilestone.targetCategoryId || "__all__"} onValueChange={v => setNewMilestone({...newMilestone, targetCategoryId: v, targetSubcategoryId: undefined})}>
                    <SelectTrigger><SelectValue placeholder="Select Category..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Categories (excluding N2U)</SelectItem>
                      {categories.map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Select Service</Label>
                  <Select value={newMilestone.targetSubcategoryId || ""} onValueChange={v => setNewMilestone({...newMilestone, targetSubcategoryId: v})}>
                    <SelectTrigger><SelectValue placeholder="Select a Service..." /></SelectTrigger>
                    <SelectContent>
                      {(newMilestone.targetCategoryId && newMilestone.targetCategoryId !== '__all__'
                        ? subcategories.filter(s => s.categoryId === newMilestone.targetCategoryId)
                        : subcategories
                      ).map(s => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Reward Coins</Label>
              <Input type="number" placeholder="e.g. 100" value={newMilestone.rewardCoins} onChange={e => setNewMilestone({...newMilestone, rewardCoins: e.target.value})} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMilestoneModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateMilestone}>Create Milestone</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
    </RequirePermission>
  );
}
