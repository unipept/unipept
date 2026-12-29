import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { isSameQuestion } from "@/logic/processors/study/StudyQuestion";
import type { StudyQuestion } from "@/logic/processors/study/StudyQuestion";
import useStudyStore from "@/store/StudyStore";

/**
 * The questions that the user asked about the comparison. They stay when the user goes to another page, because every
 * question makes the answers of all of them stricter. Other groups or samples start without questions.
 */
const useStudyQuestionStore = defineStore("studyQuestionStore", () => {
    const study = useStudyStore();

    const questions = ref<StudyQuestion[]>([]);
    const shownPlace = ref(0);
    /** The question of which the answer is shown. */
    const shown = computed((): StudyQuestion | undefined => questions.value[shownPlace.value]);

    /** Shows the answer. The same question counts once. */
    const ask = (question: StudyQuestion) => {
        const place = questions.value.findIndex(other => isSameQuestion(other, question));
        if (place < 0) {
            questions.value.push(question);
        }
        shownPlace.value = place < 0 ? questions.value.length - 1 : place;
    };

    const clear = () => {
        questions.value = [];
        shownPlace.value = 0;
    };
    // The comparison is gone after a change of the groups, samples or settings. A new one of the same groups replaces it
    watch(() => study.comparison === undefined, isGone => {
        if (isGone) {
            clear();
        }
    }, { flush: "sync" });

    return { questions, shown, ask, clear };
});

export default useStudyQuestionStore;
