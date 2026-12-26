#!/bin/zsh
# Checks freshly built data, then adds it to web/data as a release that starts on a future day,
# so nobody's puzzle changes halfway through a day. Usage: release.sh [start date, default two days ahead]
set -eu; from=${1:-$(perl -MPOSIX -e 'print strftime("%Y-%m-%d",gmtime(time+2*86400))')}; new=tools/raw/players.json; ix=web/data/index.json
fail(){ echo "NOT RELEASED: $1" >&2; exit 1 }
n=$(jq length $new)
if [[ -s $ix ]]; then old=web/data/$(jq -r '.[-1].dir' $ix)/players.json; o=$(jq length $old); (( n >= o*95/100 )) || fail "only $n players, was $o"
else (( n > 5000 )) || fail "only $n players"; fi
# retired players' totals can never change, so they catch a broken parse or a vandalised page
for t in "Alan Shearer:260:441" "Thierry Henry:175:258" "Frank Lampard:177:609" "Wayne Rooney:208:491" "Sergio Agüero:184:275" "Steven Gerrard:120:504" "Didier Drogba:104:254" "Paul Scholes:107:499"; do
  p=("${(@s/:/)t}"); got=$(jq -r --arg n "$p[1]" 'map(select(.n==$n))[0]|"\(.G):\(.A)"' $new); [[ $got == "$p[2]:$p[3]" ]] || fail "$p[1] is $got, expected $p[2]:$p[3]"; done
# matters of record that were once wrong, and the clubs-per-player record
jq -e 'def at(n;c;y): any(.[]|select(.n==n).s[]; .[0]==c and any(.[6][]; (if type=="array" then .[0] else . end)==y));
  at("James Beattie";"Blackpool";2010) and at("Hermann Hreiðarsson";"Wimbledon";1999) and at("Hermann Hreiðarsson";"Portsmouth";2007) and at("Didier Drogba";"Chelsea";2014) and at("Benik Afobe";"Bournemouth";2015)
 
  and (.[]|select(.n=="Serge Gnabry").p|index("FW")!=null and index("MF")!=null) and (.[]|select(.n=="Vurnon Anita")|.c=="Curaçao" and .o==["Netherlands"]) and all(.[]; (.c//"")|test("school|semi-pro|junior|futures|A2";"i")|not)
  and (.[]|select(.n=="Marcus Bent").s|map(.[0])|unique|length)==8 and all(.[]; .r>=0 and (.w|length)>0) and ([.[]|select(.r==5)]|length)>=60' $new >/dev/null || fail "the club records or grades look wrong"
m=$(jq '[.[]|select(any(.s[];(.[6][0]|type)=="array"))]|length' $new); (( m >= n*70/100 )) || fail "only $m players have season records"
# trivia: the lists must be complete enough, and everyone needs a page view count
t=tools/raw/trivia.json; jq -e '(.clubs|length)>=51 and ([.clubs[]|select(.won==1)]|length)>=7 and ([.managers[]|select(.won==1)]|length)>=10 and (.managers|length)>=240 and (.lists.boot|length)>=20 and (.lists.glove|length)>=10 and (.lists.season|length)>=20 and (.tables|length)>=34 and .tables["2003"][0]=="Arsenal" and .tables["1992"][2]=="Norwich" and .titles["1994"]=="Kenny Dalglish" and (.honours|length)>=180 and (.honours["Thierry Henry"].toty|length)==6 and .honours["Alan Shearer"].hof==1 and ([.views[]|select(.==0)]|length)<60' $t >/dev/null || fail "the trivia lists look incomplete"
(( $(jq '[.[]|select(.c==null)]|length' $new) < 15 )) || fail "too many players without a nationality"
mkdir -p web/data/$from; cp $new $t web/data/$from/; [[ -s $ix ]] || echo '[]' > $ix
jq -c --arg d $from --arg t $(date -u +%Y-%m-%d) 'map(select(.dir!=$d))+[{from:$d,dir:$d}]|sort_by(.from)|(map(select(.from<=$t))|.[-2:])+map(select(.from>$t))' $ix > $ix.tmp && mv $ix.tmp $ix
for d in web/data/*(/); do jq -e --arg d ${d:t} 'any(.dir==$d)' $ix >/dev/null || rm -r $d; done # keep the live release, the one before it, and any still to come
echo "released $n players, starting $from"
