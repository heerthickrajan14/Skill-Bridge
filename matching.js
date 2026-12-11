/**
 * EDULINKERS — Skill Matching & Application Validation Module
 * Implements the top-down algorithm and validation rules from SIH26044 (Slides 7–12).
 */
(function (global) {
  function normalizeSkill(skill) {
    return String(skill || '').trim().toLowerCase();
  }

  function getTodayIsoDate() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  /**
   * Checks whether an opportunity's deadline is still open (>= today).
   */
  function isDeadlineOpen(deadlineStr) {
    if (!deadlineStr) return false;
    return deadlineStr >= getTodayIsoDate();
  }

  /**
   * Evaluates student skills against an opportunity's required skills.
   * Returns matched skills, missing skills, boolean match flag, and percentage score.
   */
  function evaluateSkillMatch(studentSkills, requiredSkills) {
    const studentSet = new Set((studentSkills || []).map(normalizeSkill).filter(Boolean));
    const required = (requiredSkills || []).map((s) => String(s).trim()).filter(Boolean);

    if (required.length === 0) {
      return {
        isMatch: true,
        matchScore: 100,
        matchedSkills: [],
        missingSkills: []
      };
    }

    const matchedSkills = [];
    const missingSkills = [];

    for (const reqSkill of required) {
      if (studentSet.has(normalizeSkill(reqSkill))) {
        matchedSkills.push(reqSkill);
      } else {
        missingSkills.push(reqSkill);
      }
    }

    const matchScore = Math.round((matchedSkills.length / required.length) * 100);
    return {
      isMatch: matchedSkills.length > 0,
      matchScore,
      matchedSkills,
      missingSkills
    };
  }

  /**
   * Loops over all opportunities and attaches skill match metadata (Slide 8 & 10).
   */
  function matchOpportunitiesForStudent(studentSkills, opportunities) {
    const results = [];
    for (const opp of opportunities) {
      const match = evaluateSkillMatch(studentSkills, opp.requiredSkills);
      results.push({
        opportunity: opp,
        ...match
      });
    }
    return results;
  }

  /**
   * Validates whether a student can submit an application for a given opportunity (Slide 9 & 10).
   * Checks:
   *  1. Opportunity exists
   *  2. Opportunity status is 'active'
   *  3. Deadline has not passed
   *  4. Student has not already applied
   */
  function validateApplicationSubmission(opportunity, applications, studentId) {
    if (!opportunity) {
      return { valid: false, reason: 'Invalid or closed opportunity: listing not found.' };
    }

    if (opportunity.status !== 'active') {
      return {
        valid: false,
        reason: 'Invalid or closed opportunity: this listing has been closed by the company.'
      };
    }

    if (!isDeadlineOpen(opportunity.deadline)) {
      return {
        valid: false,
        reason: `Invalid or closed opportunity: the application deadline (${opportunity.deadline}) has passed.`
      };
    }

    const alreadyApplied = (applications || []).some(
      (app) => app.opportunityId === opportunity.id && app.studentId === studentId
    );
    if (alreadyApplied) {
      return {
        valid: false,
        reason: 'You have already submitted an application for this opportunity.'
      };
    }

    return { valid: true, reason: '' };
  }

  global.EduMatcher = {
    normalizeSkill,
    getTodayIsoDate,
    isDeadlineOpen,
    evaluateSkillMatch,
    matchOpportunitiesForStudent,
    validateApplicationSubmission
  };
})(window);
