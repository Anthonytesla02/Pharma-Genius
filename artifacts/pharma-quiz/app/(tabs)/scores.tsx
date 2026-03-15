import React from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useApp, QuizScore } from "@/context/AppContext";
import { Colors } from "@/constants/colors";

function ScoreCard({ score, index }: { score: QuizScore; index: number }) {
  const pct = score.percentage;
  const barColor = pct >= 80 ? Colors.success : pct >= 60 ? Colors.warning : Colors.error;
  const barBg = pct >= 80 ? Colors.successLight : pct >= 60 ? Colors.warningLight : Colors.errorLight;
  const modeLabel = score.mode === "brand_to_ingredient" ? "Brand → Ingredient" : "Ingredient → Brand";
  const date = new Date(score.completedAt);
  const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={styles.scoreCard}>
      <View style={styles.scoreCardHeader}>
        <View style={styles.rankBadge}>
          <Text style={styles.rankText}>#{index + 1}</Text>
        </View>
        <View style={styles.scoreCardInfo}>
          <Text style={styles.scoreMode}>{modeLabel}</Text>
          <Text style={styles.scoreDate}>{dateStr} · {timeStr}</Text>
        </View>
        <View style={[styles.pctBadge, { backgroundColor: barBg }]}>
          <Text style={[styles.pctText, { color: barColor }]}>{pct}%</Text>
        </View>
      </View>
      <View style={styles.scoreDetails}>
        <View style={styles.scoreDetailItem}>
          <MaterialCommunityIcons name="star" size={14} color={Colors.gold} />
          <Text style={styles.scoreDetailText}>{score.score} pts</Text>
        </View>
        <View style={styles.scoreDetailItem}>
          <Feather name="check-circle" size={14} color={Colors.success} />
          <Text style={styles.scoreDetailText}>
            {Math.round((pct / 100) * score.totalQuestions)}/{score.totalQuestions}
          </Text>
        </View>
      </View>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${pct}%` as any, backgroundColor: barColor }]} />
      </View>
    </View>
  );
}

function EmptyScores() {
  return (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons name="chart-bar" size={52} color={Colors.textTertiary} />
      <Text style={styles.emptyTitle}>No scores yet</Text>
      <Text style={styles.emptySubtitle}>Complete a quiz to see your results here</Text>
    </View>
  );
}

function StatsHeader({ scores }: { scores: QuizScore[] }) {
  if (scores.length === 0) return null;
  const best = Math.max(...scores.map((s) => s.percentage));
  const avg = Math.round(scores.reduce((s, q) => s + q.percentage, 0) / scores.length);
  const totalPts = scores.reduce((s, q) => s + q.score, 0);

  return (
    <View style={styles.statsContainer}>
      <View style={styles.statCard}>
        <Text style={styles.statValue}>{best}%</Text>
        <Text style={styles.statLabel}>Best</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statValue}>{avg}%</Text>
        <Text style={styles.statLabel}>Average</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statValue}>{totalPts}</Text>
        <Text style={styles.statLabel}>Total Pts</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statValue}>{scores.length}</Text>
        <Text style={styles.statLabel}>Quizzes</Text>
      </View>
    </View>
  );
}

export default function ScoresScreen() {
  const insets = useSafeAreaInsets();
  const { scores, isLoadingScores } = useApp();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 84 : 90;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Scores</Text>
        <Text style={styles.headerSub}>Your quiz history</Text>
      </View>

      {isLoadingScores ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={scores}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item, index }) => <ScoreCard score={item} index={index} />}
          ListHeaderComponent={<StatsHeader scores={scores} />}
          ListEmptyComponent={<EmptyScores />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPad },
            scores.length === 0 && styles.listEmpty,
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  headerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingHorizontal: 20,
  },
  listEmpty: {
    flex: 1,
  },
  statsContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  scoreCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  scoreCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  rankText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  scoreCardInfo: {
    flex: 1,
  },
  scoreMode: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  scoreDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 1,
  },
  pctBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pctText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  scoreDetails: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 10,
  },
  scoreDetailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  scoreDetailText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  progressBar: {
    height: 6,
    backgroundColor: Colors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
  },
});
