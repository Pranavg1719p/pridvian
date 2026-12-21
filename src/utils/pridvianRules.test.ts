import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessCommunityFeatures,
  isAdminOrModerator,
  sanitizeExternalUrl,
  validateGoogleDriveUrl,
  parseYouTubePlaylistUrl,
  calculateProjectPopularityScore,
  isGenuineLearningEvent,
  formatCompactCount,
  computeMarksPercentage,
  computeAcademicFormCompletion,
} from './pridvianRules';

test('membership guard blocks newcomers and suspended accounts', () => {
  assert.equal(
    canAccessCommunityFeatures({ membershipStatus: 'newcomer', role: 'student', isSuspended: false }),
    false
  );
  assert.equal(
    canAccessCommunityFeatures({ membershipStatus: 'selected', role: 'student', isSuspended: true }),
    false
  );
  assert.equal(
    canAccessCommunityFeatures({ membershipStatus: 'selected', role: 'student', isSuspended: false }),
    true
  );
  assert.equal(
    canAccessCommunityFeatures({ membershipStatus: 'newcomer', role: 'admin', isSuspended: false }),
    true
  );
  assert.equal(
    isAdminOrModerator({ membershipStatus: 'selected', role: 'student', isSuspended: false }),
    false
  );
  assert.equal(
    isAdminOrModerator({ membershipStatus: 'selected', role: 'moderator', isSuspended: false }),
    true
  );
});

test('URL sanitization blocks javascript: and data: schemes', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeExternalUrl('https://github.com/pridvian/sol'), 'https://github.com/pridvian/sol');
});

test('Google Drive validator accepts drive/docs hosts and rejects spoofs', () => {
  assert.equal(validateGoogleDriveUrl('https://drive.google.com/drive/folders/1abcXYZ').valid, true);
  assert.equal(validateGoogleDriveUrl('https://docs.google.com/document/d/123').valid, true);
  assert.equal(validateGoogleDriveUrl('https://evil-drive.google.com.attacker.io/file').valid, false);
});

test('YouTube playlist parser extracts list ID and rejects non-playlist links', () => {
  const ok = parseYouTubePlaylistUrl('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf');
  assert.equal(ok.valid, true);
  assert.equal(ok.playlistId, 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf');

  const bad = parseYouTubePlaylistUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(bad.valid, false);
});

test('project popularity score prevents single-vote inflation over well-reviewed projects', () => {
  const singleVoteFiveStar = calculateProjectPopularityScore({
    averageRating: 5.0,
    ratingCount: 1,
    feedbackCount: 0,
    viewCount: 10,
  });
  const establishedProject = calculateProjectPopularityScore({
    averageRating: 4.8,
    ratingCount: 28,
    feedbackCount: 12,
    viewCount: 2400,
  });
  assert.ok(establishedProject > singleVoteFiveStar);
});

test('learning tracker rejects hidden tabs and rapid duplicate pings', () => {
  assert.equal(
    isGenuineLearningEvent({
      eventType: 'progress_heartbeat',
      activeSeconds: 30,
      tabVisible: false,
      secondsSinceLastPing: 30,
    }).accepted,
    false
  );
  assert.equal(
    isGenuineLearningEvent({
      eventType: 'progress_heartbeat',
      activeSeconds: 30,
      tabVisible: true,
      secondsSinceLastPing: 4,
    }).accepted,
    false
  );
  assert.equal(
    isGenuineLearningEvent({
      eventType: 'video_completed',
      activeSeconds: 45,
      tabVisible: true,
      secondsSinceLastPing: 30,
    }).accepted,
    true
  );
});

test('compact formatter formats counts cleanly', () => {
  assert.equal(formatCompactCount(12500), '12.5k');
  assert.equal(formatCompactCount(980), '980');
});

test('academic marks percentage and form completion calculations work accurately', () => {
  assert.equal(computeMarksPercentage('475', '500'), '95.00');
  assert.equal(computeMarksPercentage('550', '500'), '');
  assert.equal(computeMarksPercentage('abc', '500'), '');
  assert.equal(
    computeAcademicFormCompletion({
      phone: '9876543210',
      city: 'Pune',
      tenthBoard: 'CBSE',
      tenthPercentage: '95.00',
      twelfthBoard: 'CBSE',
      twelfthPercentage: '93.33',
      competitiveExams: [{ examName: 'JEE Main', scoreOrPercentile: '98.7 percentile' }],
      collegeName: 'COEP',
      degreeBranch: 'B.Tech CSE',
      careerGoal: 'ML Systems Engineer',
    }),
    100
  );
  assert.equal(computeAcademicFormCompletion({ phone: '9876543210', competitiveExams: [] }), 10);
});

