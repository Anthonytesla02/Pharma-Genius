import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Alert,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp, QuizSession, AnswerResult } from "@/context/AppContext";
import { Colors } from "@/constants/colors";

type QuizState = "loading" | "question" | "feedback" | "done";

export default function QuizPlayScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const insets = useSafeAreaInsets();
  const { startQuizSession, submitAnswer } = useApp();

  const [state, setState] = useState<QuizState>("loading");
  const [session, setSession] = useState<QuizSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [lastResult, setLastResult] = useState<AnswerResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const feedbackScale = useRef(new Animated.Value(0)).current;

  const initSession = useCallback(async () => {
    try {
      const sess = await startQuizSession(mode as "brand_to_ingredient" | "ingredient_to_brand");
      if (sess.totalQuestions === 0) {
        Alert.alert("No questions available", "Add drugs with active ingredients to start a quiz.", [
          { text: "OK", onPress: () => router.back() },
        ]);
        return;
      }
      setSession(sess);
      setState("question");
      animateIn();
      animateProgress(1, sess.totalQuestions);
    } catch (e) {
      Alert.alert("Error", "Failed to start quiz. Make sure you have drugs with active ingredients.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    }
  }, [mode, startQuizSession]);

  useEffect(() => {
    initSession();
  }, []);

  const animateIn = () => {
    fadeAnim.setValue(0);
    scaleAnim.setValue(0.95);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 100, friction: 8, useNativeDriver: true }),
    ]).start();
  };

  const animateProgress = (current: number, total: number) => {
    Animated.timing(progressAnim, {
      toValue: current / total,
      duration: 400,
      useNativeDriver: false,
    }).start();
  };

  const showFeedback = (correct: boolean) => {
    feedbackScale.setValue(0);
    Animated.spring(feedbackScale, {
      toValue: 1,
      tension: 120,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const handleSubmit = useCallback(async () => {
    if (!session?.question || !answer.trim()) return;
    Keyboard.dismiss();
    setIsSubmitting(true);
    try {
      const result = await submitAnswer(session.sessionId, session.question.questionId, answer.trim());
      setLastResult(result);
      setState("feedback");
      showFeedback(result.correct);
      if (result.correct) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      if (result.completed) {
        setTimeout(() => {
          router.replace({
            pathname: "/quiz/result",
            params: {
              score: result.finalScore?.toString(),
              total: result.totalQuestions?.toString(),
              mode,
            },
          });
        }, 1800);
      }
    } catch (e) {
      Alert.alert("Error", "Failed to submit answer");
    } finally {
      setIsSubmitting(false);
    }
  }, [session, answer, submitAnswer, mode]);

  const handleNext = useCallback(() => {
    if (!lastResult) return;
    if (lastResult.nextQuestion) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              currentQuestion: prev.currentQuestion + 1,
              score: lastResult.totalScore,
              question: lastResult.nextQuestion,
            }
          : prev
      );
      setAnswer("");
      setState("question");
      animateIn();
      if (session) {
        animateProgress(session.currentQuestion + 1, session.totalQuestions);
      }
    }
  }, [lastResult, session]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  if (state === "loading") {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Preparing quiz...</Text>
      </View>
    );
  }

  if (!session) return null;

  const progress = session.currentQuestion / session.totalQuestions;
  const modeLabel = mode === "brand_to_ingredient" ? "Brand → Ingredient" : "Ingredient → Brand";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.container, { paddingTop: topPad, paddingBottom: bottomPad }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert("Exit Quiz", "Are you sure you want to exit? Your progress will be lost.", [
                { text: "Stay", style: "cancel" },
                { text: "Exit", style: "destructive", onPress: () => router.back() },
              ]);
            }}
            style={styles.exitBtn}
          >
            <Feather name="x" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.modeLabel}>{modeLabel}</Text>
            <Text style={styles.questionNum}>{session.currentQuestion} / {session.totalQuestions}</Text>
          </View>

          <View style={styles.scoreBox}>
            <MaterialCommunityIcons name="star" size={14} color={Colors.gold} />
            <Text style={styles.scoreText}>{session.score}</Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0%", "100%"],
                }),
              },
            ]}
          />
        </View>

        {/* Question */}
        <Animated.View
          style={[styles.questionContainer, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}
        >
          <View style={styles.questionCard}>
            <View style={styles.questionIconRow}>
              <View style={styles.questionIcon}>
                <MaterialCommunityIcons
                  name={mode === "brand_to_ingredient" ? "pill" : "flask-outline"}
                  size={24}
                  color={Colors.primary}
                />
              </View>
            </View>
            <Text style={styles.questionPrompt}>{session.question?.prompt}</Text>
          </View>
        </Animated.View>

        {/* Answer + Feedback */}
        {state === "question" && (
          <View style={styles.answerSection}>
            <TextInput
              style={styles.answerInput}
              value={answer}
              onChangeText={setAnswer}
              placeholder={
                mode === "brand_to_ingredient"
                  ? "Enter active ingredient..."
                  : "Enter brand name..."
              }
              placeholderTextColor={Colors.textTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.submitBtn, (!answer.trim() || isSubmitting) && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={!answer.trim() || isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <>
                  <Text style={styles.submitBtnText}>Submit</Text>
                  <Feather name="arrow-right" size={18} color={Colors.textInverse} />
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {state === "feedback" && lastResult && (
          <Animated.View style={[styles.feedbackSection, { transform: [{ scale: feedbackScale }] }]}>
            <View style={[styles.feedbackCard, lastResult.correct ? styles.feedbackCorrect : styles.feedbackWrong]}>
              <View style={styles.feedbackIconRow}>
                <MaterialCommunityIcons
                  name={lastResult.correct ? "check-circle" : "close-circle"}
                  size={32}
                  color={lastResult.correct ? Colors.success : Colors.error}
                />
                <Text style={[styles.feedbackTitle, lastResult.correct ? styles.feedbackTitleCorrect : styles.feedbackTitleWrong]}>
                  {lastResult.correct ? "Correct!" : "Not quite"}
                </Text>
                {lastResult.correct && (
                  <View style={styles.pointsBadge}>
                    <MaterialCommunityIcons name="star" size={12} color={Colors.gold} />
                    <Text style={styles.pointsText}>+{lastResult.pointsEarned}</Text>
                  </View>
                )}
              </View>
              {!lastResult.correct && (
                <View style={styles.correctAnswerBox}>
                  <Text style={styles.correctAnswerLabel}>Correct answer:</Text>
                  <Text style={styles.correctAnswerValue}>{lastResult.correctAnswer}</Text>
                </View>
              )}
            </View>
            {!lastResult.completed && (
              <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.nextBtnText}>Next</Text>
                <Feather name="arrow-right" size={18} color={Colors.textInverse} />
              </TouchableOpacity>
            )}
          </Animated.View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  exitBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  modeLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  questionNum: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginTop: 1,
  },
  scoreBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.goldLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scoreText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
  },
  progressContainer: {
    height: 4,
    backgroundColor: Colors.border,
    marginHorizontal: 16,
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 24,
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  questionContainer: {
    paddingHorizontal: 20,
    flex: 1,
    justifyContent: "center",
    maxHeight: 280,
  },
  questionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  questionIconRow: {
    alignItems: "center",
    marginBottom: 16,
  },
  questionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  questionPrompt: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    textAlign: "center",
    lineHeight: 26,
  },
  answerSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
    gap: 12,
  },
  answerInput: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    borderWidth: 2,
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  submitBtnDisabled: {
    opacity: 0.5,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitBtnText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textInverse,
  },
  feedbackSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  feedbackCard: {
    borderRadius: 20,
    padding: 20,
  },
  feedbackCorrect: {
    backgroundColor: Colors.successLight,
    borderWidth: 1.5,
    borderColor: Colors.success,
  },
  feedbackWrong: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1.5,
    borderColor: Colors.error,
  },
  feedbackIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  feedbackTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    flex: 1,
  },
  feedbackTitleCorrect: {
    color: Colors.success,
  },
  feedbackTitleWrong: {
    color: Colors.error,
  },
  pointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.goldLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pointsText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
  },
  correctAnswerBox: {
    backgroundColor: "rgba(255,59,48,0.08)",
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  correctAnswerLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  correctAnswerValue: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  nextBtnText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textInverse,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 16,
  },
});
