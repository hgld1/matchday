#!/bin/zsh
# The Wikipedia article of everyone in "Category:Premier League players", which lists all who have played in it.
# Then keeps the parts build.pl needs: the infobox, the career statistics tables and the honours. Resumable: only asks
# for articles not saved yet. One request at a time, waiting whenever Wikipedia asks. Run from the project root.
set -u; setopt null_glob
r=tools/raw; w=$r/wiki; mkdir -p $w $r/todo $r/pages; source tools/ask.zsh
if [[ ! -s $r/category.txt ]]; then c=(); : > $r/category.part
  while :; do ask $r/cat.json -G -d 'action=query&list=categorymembers&cmtitle=Category:Premier_League_players&cmlimit=500&cmnamespace=0&format=json&formatversion=2' $c || exit 1
    jq -r '.query.categorymembers[].title' $r/cat.json >> $r/category.part; n=$(jq -r '.continue.cmcontinue // ""' $r/cat.json); [[ -z $n ]] && break; c=(--data-urlencode "cmcontinue=$n"); sleep 1; done
  mv $r/category.part $r/category.txt; fi
# the category can lag behind for new signings, so add everyone in the current squads (build.pl drops those yet to play)
if [[ ! -s $r/squads.txt ]]; then y=$(tail -1 $r/seasons_extra.tsv | cut -f1)
  ask $r/squads.json --data-urlencode "titles=$(grep "^$y" $r/seasons_extra.tsv | cut -f2 | sed 's/^/Template:/; s/$/ squad/' | paste -sd'|' -)" -d 'action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2' || exit 1
  jq -r '.query.pages[]|(.revisions[0].slots.main.content // error("no squad: "+.title))|split("\n")[]|select(test("\\bno *=|squad player|football squad";"i"))' $r/squads.json | grep -oE '\[\[[^]|]+' | cut -c3- | grep -vE 'F\.C\.|^(Category|Template|File):' | sort -u > $r/squads.txt; echo "current squads: $(( $(wc -l < $r/squads.txt) )) names"; fi
want(){ cat $r/category.txt $r/squads.txt tools/extra_titles.txt | awk 'NF&&!s[$0]++' }
trim(){ local f; f=($r/pages/*.gz); for g in $f; do [[ -s $w/${g:t:r}.tsv ]] || echo $g; done | xargs -P 4 -n 12 perl tools/trim.pl $w }
for pass in 1 2 3 4; do trim
  cat $w/*.tsv /dev/null | cut -f1 | sort -u > $r/have.txt; want | grep -vxFf $r/have.txt > $r/todo.txt
  [[ -s $r/todo.txt ]] || break; echo "pass $pass: $(( $(wc -l < $r/todo.txt) )) to fetch"
  rm -f $r/todo/t_*; split -l 50 -a 3 $r/todo.txt $r/todo/t_; id=$(date +%s)
  for f in $r/todo/t_*; do ask $r/pages/$id-${f:t}.gz --data-urlencode "titles=$(paste -sd'|' $f)" -d 'action=query&prop=revisions|pageprops&ppprop=wikibase_item&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2'; sleep 4; done
done
trim; all=$(want | wc -l) got=$(cat $w/*.tsv | cut -f1 | sort -u | wc -l); echo "articles: $((got)) of $((all))"
(( got >= all*99/100 && all > 5000 )) || { echo "too few articles, try again later" >&2; exit 1 }
