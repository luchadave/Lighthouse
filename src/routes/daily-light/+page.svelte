<script lang="ts">
  import { onMount } from 'svelte';
  import ScripturePassage from '../../lib/components/lighthouse/ScripturePassage.svelte';
  import { ChevronLeft, ChevronRight, BookOpen } from '@lucide/svelte';

  type LessonSet = {
    first: string | null;
    second: string | null;
    gospel: string | null;
  };

  type DailyReadings = {
    date: string;
    year: string;
    season: string;
    week?: string;
    day: string;
    title: string | null;
    psalms: {
      morning: string[];
      evening: string[];
    };
    lessons: LessonSet | {
      morning: LessonSet;
      evening: LessonSet;
    };
  };

  let selectedDate = $state('');
  let readings = $state<DailyReadings | null>(null);
  let selectedPassage = $state<string | null>(null);
  let loading = $state(true);
  let error = $state('');
  let requestNumber = 0;

  function localDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  function formattedDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
      undefined,
      { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
    );
  }

  function changeDay(offset: number) {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const next = new Date(year, month - 1, day + offset);

    selectedDate = localDateString(next);
    void loadReadings();
  }

  async function loadReadings() {
    const request = ++requestNumber;
    selectedPassage = null;
    loading = true;
    error = '';

    try {
      const response = await fetch(
        `/api/daily-light?date=${encodeURIComponent(selectedDate)}`
      );

      if (!response.ok) {
        throw new Error('Readings unavailable for this date.');
      }

      const result: DailyReadings = await response.json();

      if (request === requestNumber) {
        readings = result;
      }
    } catch {
      if (request === requestNumber) {
        readings = null;
        error = 'Unable to load the appointed readings.';
      }
    } finally {
      if (request === requestNumber) loading = false;
    }
  }

  function isSplitLessons(
    value: DailyReadings['lessons']
  ): value is { morning: LessonSet; evening: LessonSet } {
    return 'morning' in value;
  }

  function lessonList(
    value: DailyReadings['lessons'],
    office: 'morning' | 'evening',
    year: string
  ): { label: string; reference: string }[] {
    const split = isSplitLessons(value);

    const lessons = split ? value[office] : value;

    if (!lessons) return [];

    // Special days already assign lessons to each office.
    if (split) {
      return [
        { label: 'First Lesson', reference: lessons.first },
        { label: 'Second Lesson', reference: lessons.second },
        { label: 'Gospel', reference: lessons.gospel }
      ].filter(
        (item): item is { label: string; reference: string } =>
          typeof item.reference === 'string'
      );
    }

    // BCP 1979, Daily Office Lectionary, page 934.
    // Year One: Gospel at Evening Prayer.
    // Year Two: Gospel at Morning Prayer.
    const selected = year === 'Year One'
      ? office === 'morning'
        ? [
            { label: 'Old Testament', reference: lessons.first },
            { label: 'Second Lesson', reference: lessons.second }
          ]
        : [
            { label: 'Gospel', reference: lessons.gospel }
          ]
      : office === 'morning'
        ? [
            { label: 'Old Testament', reference: lessons.first },
            { label: 'Gospel', reference: lessons.gospel }
          ]
        : [
            { label: 'Second Lesson', reference: lessons.second }
          ];

    return selected.filter(
      (item): item is { label: string; reference: string } =>
        typeof item.reference === 'string'
    );
  }

  onMount(() => {
    selectedDate = localDateString(new Date());
    void loadReadings();
  });
</script>

<svelte:head>
  <title>Daily Light — Lighthouse</title>
</svelte:head>

<section class="daily-light-page">
  <header class="page-header">
    <div class="heading">
      <BookOpen size={24} strokeWidth={1.6} />
      <h1>Daily Light</h1>
    </div>

    <p class="subtitle">The Daily Office · Book of Common Prayer (1979)</p>
  </header>

  {#if selectedDate}
    <div class="date-navigation">
      <button
        type="button"
        onclick={() => changeDay(-1)}
        aria-label="Previous day"
      >
        <ChevronLeft size={20} />
      </button>

      <div class="date-label">{formattedDate(selectedDate)}</div>

      <button
        type="button"
        onclick={() => changeDay(1)}
        aria-label="Next day"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  {/if}

  {#if loading}
    <p class="message">Loading today's readings…</p>
  {:else if error}
    <p class="message error" role="alert">{error}</p>
  {:else if readings}
    <div class="liturgical-heading">
      <div class="season">{readings.season === 'The Season after Pentecost'
        ? 'Ordinary Time'
        : readings.season} · {readings.year}</div>
      <h2>{readings.title ||
        (readings.week?.startsWith('Proper ')
          ? readings.week.replace('Proper ', 'Week ')
          : readings.week) ||
        readings.day}</h2>
      {#if readings.title && readings.week}
        <p>{readings.week.startsWith('Proper ')
          ? readings.week.replace('Proper ', 'Week ')
          : readings.week}</p>
      {/if}
    </div>

    <div class="office-grid">
      {#each ['morning', 'evening'] as office}
        <section class="office">
          <h3>{office === 'morning' ? 'Morning Prayer' : 'Evening Prayer'}</h3>

          <h4>Psalms</h4>
          <div class="references">
            {#each readings.psalms[office as 'morning' | 'evening'] as psalm}
              {#key `${readings.date}:${office}:psalm:${psalm}`}
                <ScripturePassage
                  reference={`Ps ${psalm}`}
                  onSelect={(reference) => {
                    selectedPassage = reference;
                  }}
                />
              {/key}
            {/each}
          </div>

          <h4>Scripture Readings</h4>
          <div class="references">
            {#each lessonList(
              readings.lessons,
              office as 'morning' | 'evening',
              readings.year
            ) as lesson}
              <div class="reading">
                <span class="reading-label">{lesson.label}</span>
                {#key `${readings.date}:${office}:${lesson.reference}`}
                  <ScripturePassage
                    reference={lesson.reference}
                    onSelect={(reference) => {
                      selectedPassage = reference;
                    }}
                  />
                {/key}
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>

    {#if selectedPassage}
      <section class="reader-panel" aria-label="Scripture reader">
        <div class="reader-header">
          <h3>Scripture Reading</h3>
          <button
            type="button"
            onclick={() => selectedPassage = null}
            aria-label="Close Scripture reading"
          >
            Close
          </button>
        </div>

        {#key selectedPassage}
          <ScripturePassage
            reference={selectedPassage}
            autoOpen
          />
        {/key}
      </section>
    {/if}

    <p class="attribution">
      Daily Office lectionary · Scripture text integration forthcoming.
    </p>
  {/if}
</section>

<style>
  .daily-light-page {
    max-width: 950px;
    margin: 0 auto;
  }

  .page-header {
    margin-bottom: 32px;
  }

  .heading {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .heading :global(svg) {
    color: #f472b6;
  }

  h1 {
    font-size: 27px;
    font-weight: 650;
    letter-spacing: -0.035em;
    margin: 0;
  }

  .subtitle {
    margin: 10px 0 0;
    color: #a3a3a3;
  }

  .date-navigation {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 12px;
    border: 1px solid #262626;
    border-radius: 12px;
    margin-bottom: 30px;
  }

  .date-navigation button {
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 8px;
    width: 38px;
    height: 38px;
    background: #171717;
    color: #f5f5f5;
    cursor: pointer;
  }

  .date-navigation button:hover {
    background: #2c2029;
    color: #f472b6;
  }

  .date-label {
    text-align: center;
    font-size: 15px;
    font-weight: 550;
  }

  .liturgical-heading {
    text-align: center;
    margin-bottom: 32px;
  }

  .season {
    color: #f472b6;
    font-size: 12px;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.09em;
  }

  h2 {
    margin: 12px 0 6px;
    font-size: 23px;
    font-weight: 600;
  }

  .liturgical-heading p {
    margin: 0;
    color: #a3a3a3;
  }

  .office-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
  }

  .office {
    background: #111111;
    border: 1px solid #262626;
    border-radius: 14px;
    padding: 25px;
  }

  h3 {
    margin: 0 0 25px;
    font-size: 19px;
    font-weight: 600;
  }

  h4 {
    margin: 25px 0 12px;
    color: #a3a3a3;
    font-size: 11px;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.09em;
  }

  .references {
    display: flex;
    flex-direction: column;
    gap: 13px;
  }

  .reading {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .reading-label {
    font-size: 12px;
    color: #a3a3a3;
  }


  .message {
    text-align: center;
    color: #a3a3a3;
    padding: 30px;
  }

  .error {
    color: #f472b6;
  }

  .attribution {
    color: #737373;
    text-align: center;
    font-size: 11px;
    margin-top: 30px;
  }

  @media (max-width: 750px) {
    .office-grid {
      grid-template-columns: 1fr;
    }

    .office {
      padding: 20px;
    }
  }

  .reader-panel {
    margin-top: 28px;
    padding: 30px 36px;
    background: #151218;
    border: 1px solid #3b2845;
    border-radius: 14px;
  }

  .reader-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding-bottom: 18px;
    margin-bottom: 22px;
    border-bottom: 1px solid #302536;
  }

  .reader-header h3 {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
  }

  .reader-header button {
    background: #251b30;
    border: 1px solid #493357;
    color: #e9d5ff;
    padding: 7px 14px;
    border-radius: 8px;
    cursor: pointer;
  }

  .reader-header button:hover {
    background: #352440;
  }

  @media (max-width: 750px) {
    .reader-panel {
      padding: 20px;
    }
  }
</style>
